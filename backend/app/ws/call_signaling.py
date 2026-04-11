import json
import logging
import uuid
from dataclasses import dataclass, field
from typing import Any

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.websockets import WebSocketState

from app.database import SessionLocal
from app.models import CallInvitation, CallRoom, User
from app.security import decode_token

router = APIRouter()
logger = logging.getLogger("meetmind.signaling")


@dataclass
class _Peer:
    user_id: uuid.UUID
    name: str
    email: str
    ws: WebSocket


@dataclass
class _Room:
    peers: dict[str, _Peer] = field(default_factory=dict)


_rooms: dict[str, _Room] = {}


def _peer_dict(p: _Peer) -> dict[str, str]:
    return {"id": str(p.user_id), "name": p.name, "email": p.email}


def _user_dict(u: User) -> dict[str, str]:
    return {"id": str(u.id), "name": u.name, "email": u.email}


def _can_join_room(db: Session, room: CallRoom, user: User) -> bool:
    if room.created_by == user.id:
        return True
    inv = db.execute(
        select(CallInvitation).where(
            CallInvitation.room_id == room.id,
            CallInvitation.user_id == user.id,
        )
    ).scalar_one_or_none()
    if inv is None:
        return False
    if inv.status == "declined":
        return False
    return True


async def _safe_send(ws: WebSocket, data: dict) -> bool:
    """Send JSON to a WebSocket, returning False on failure."""
    try:
        if ws.client_state == WebSocketState.CONNECTED:
            await ws.send_json(data)
            return True
    except Exception:
        pass
    return False


@router.websocket("/ws/calls/{room_id}")
async def call_signaling(
    websocket: WebSocket,
    room_id: uuid.UUID,
    token: str = Query(..., description="JWT access token"),
) -> None:
    # ---- AUTH + ROOM CHECK (before accept) ----
    sub = decode_token(token)
    if sub is None:
        await websocket.close(code=4401)
        return
    try:
        user_id = uuid.UUID(sub)
    except ValueError:
        await websocket.close(code=4401)
        return

    db = SessionLocal()
    try:
        user = db.get(User, user_id)
        if user is None:
            await websocket.close(code=4401)
            return
        room = db.get(CallRoom, room_id)
        if room is None or room.status != "active":
            await websocket.close(code=4404)
            return
        if not _can_join_room(db, room, user):
            await websocket.close(code=4403)
            return

        # Auto-accept pending invitation when user connects
        inv = db.execute(
            select(CallInvitation).where(
                CallInvitation.room_id == room_id,
                CallInvitation.user_id == user.id,
            )
        ).scalar_one_or_none()
        if inv is not None and inv.status == "pending":
            inv.status = "accepted"
            db.commit()

        # Capture user info while DB session is open
        user_name = user.name
        user_email = user.email
        user_obj_id = user.id
    finally:
        db.close()

    # ---- WS LIFECYCLE ----
    await websocket.accept()
    logger.info("Peer %s (%s) joined room %s", user_name, user_obj_id, room_id)

    room_key = str(room_id)
    if room_key not in _rooms:
        _rooms[room_key] = _Room()
    bucket = _rooms[room_key]

    # Tell the new peer who else is in the room
    others = [_peer_dict(p) for uid, p in bucket.peers.items()]

    peer = _Peer(user_id=user_obj_id, name=user_name, email=user_email, ws=websocket)
    bucket.peers[str(user_obj_id)] = peer

    await _safe_send(
        websocket,
        {
            "type": "room_state",
            "self_id": str(user_obj_id),
            "peers": others,
        },
    )

    # Notify existing peers that someone new joined
    join_msg = {"type": "peer_joined", "user": {"id": str(user_obj_id), "name": user_name, "email": user_email}}
    for uid_str, p in bucket.peers.items():
        if uid_str == str(user_obj_id):
            continue
        await _safe_send(p.ws, join_msg)

    # ---- MESSAGE LOOP ----
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                msg: dict[str, Any] = json.loads(raw)
            except json.JSONDecodeError:
                continue

            if msg.get("type") != "signal":
                continue
            to_id = msg.get("to_id")
            if not to_id:
                continue
            target = bucket.peers.get(str(to_id))
            if not target:
                continue
            out = {
                "type": "signal",
                "from_id": str(user_obj_id),
                "signal_type": msg.get("signal_type"),
                "to_id": str(to_id),
                "sdp": msg.get("sdp"),
                "candidate": msg.get("candidate"),
            }
            await _safe_send(target.ws, out)
    except WebSocketDisconnect:
        pass
    except Exception as e:
        logger.error("Signaling error for %s: %s", user_obj_id, e)
    finally:
        rk = str(room_id)
        logger.info("Peer %s (%s) left room %s", user_name, user_obj_id, room_id)
        if rk in _rooms and str(user_obj_id) in _rooms[rk].peers:
            del _rooms[rk].peers[str(user_obj_id)]
            left = {"type": "peer_left", "user_id": str(user_obj_id)}
            for uid_str, p in list(_rooms[rk].peers.items()):
                await _safe_send(p.ws, left)
            if not _rooms[rk].peers:
                del _rooms[rk]
