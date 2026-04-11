from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    print("WebSocket connected")

    try:
        while True:
            data = await websocket.receive_text()
            print("Received:", data)

            await websocket.send_text(f"Echo: {data}")

    except WebSocketDisconnect:
        print("WebSocket disconnected")
