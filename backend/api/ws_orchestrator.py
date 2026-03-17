import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from backend.engine.broadcast import execution_broadcaster

logger = logging.getLogger(__name__)

router = APIRouter()


@router.websocket("/ws/orchestrator")
async def ws_orchestrator(websocket: WebSocket):
    """WebSocket endpoint for real-time orchestrator dashboard updates."""
    await websocket.accept()
    await execution_broadcaster.connect(websocket)
    logger.info("Orchestrator dashboard client connected")

    try:
        # Keep connection alive — client just listens
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        logger.info("Orchestrator dashboard client disconnected")
    finally:
        execution_broadcaster.disconnect(websocket)
