import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import CallInvitation, CallRoom, User
from app.schemas import CallRoomOut, CreateCallBody, InvitationOut, TeamMemberOut

router = APIRouter(prefix="/calls", tags=["calls"])


def _room_access(db: Session, room_id: uuid.UUID, user: User) -> CallRoom | None:
    room = db.get(CallRoom, room_id)
    if room is None:
        return None
    if room.created_by == user.id:
        return room
    inv = db.execute(
        select(CallInvitation).where(
            CallInvitation.room_id == room_id,
            CallInvitation.user_id == user.id,
        )
    ).scalar_one_or_none()
    if inv is not None:
        return room
    return None


@router.post("", response_model=CallRoomOut, status_code=status.HTTP_201_CREATED)
def create_call(
    body: CreateCallBody,
    db: Annotated[Session, Depends(get_db)],
    current: Annotated[User, Depends(get_current_user)],
) -> CallRoom:
    if current.role != "manager":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only managers can start calls")

    title = (body.title or "Voice call").strip() or "Voice call"
    room = CallRoom(created_by=current.id, title=title, status="active")
    db.add(room)
    db.flush()

    for uid in body.invited_user_ids:
        if uid == current.id:
            continue
        sub = db.get(User, uid)
        if sub is None:
            continue
        if sub.manager_id != current.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"User {sub.email} is not on your team",
            )
        db.add(CallInvitation(room_id=room.id, user_id=sub.id, status="pending"))

    db.commit()
    db.refresh(room)
    return room


@router.get("/incoming", response_model=list[InvitationOut])
def incoming_invitations(
    db: Annotated[Session, Depends(get_db)],
    current: Annotated[User, Depends(get_current_user)],
) -> list[InvitationOut]:
    rows = db.execute(
        select(CallInvitation, CallRoom, User)
        .join(CallRoom, CallInvitation.room_id == CallRoom.id)
        .join(User, CallRoom.created_by == User.id)
        .where(
            CallInvitation.user_id == current.id,
            CallInvitation.status == "pending",
            CallRoom.status == "active",
        )
        .order_by(CallInvitation.created_at.desc())
    ).all()

    out: list[InvitationOut] = []
    for inv, room, host in rows:
        out.append(
            InvitationOut(
                id=inv.id,
                room=CallRoomOut.model_validate(room),
                host=TeamMemberOut.model_validate(host),
                status=inv.status,
            )
        )
    return out


@router.post("/{room_id}/accept", status_code=status.HTTP_204_NO_CONTENT)
def accept_invitation(
    room_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current: Annotated[User, Depends(get_current_user)],
) -> None:
    inv = db.execute(
        select(CallInvitation).where(
            CallInvitation.room_id == room_id,
            CallInvitation.user_id == current.id,
        )
    ).scalar_one_or_none()
    if inv is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found")
    inv.status = "accepted"
    db.commit()


@router.post("/{room_id}/decline", status_code=status.HTTP_204_NO_CONTENT)
def decline_invitation(
    room_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current: Annotated[User, Depends(get_current_user)],
) -> None:
    inv = db.execute(
        select(CallInvitation).where(
            CallInvitation.room_id == room_id,
            CallInvitation.user_id == current.id,
        )
    ).scalar_one_or_none()
    if inv is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found")
    inv.status = "declined"
    db.commit()


@router.get("/{room_id}", response_model=CallRoomOut)
def get_call(
    room_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current: Annotated[User, Depends(get_current_user)],
) -> CallRoom:
    room = _room_access(db, room_id, current)
    if room is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Call not found")
    return room
