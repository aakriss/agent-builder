import json
import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from backend.database import SessionLocal
from backend.engine.context import ExecutionContext
from backend.engine.executor import DAGExecutor
from backend.models.graph import Graph
from backend.models.execution import ExecutionRun
from backend.nodes.human_input import PauseExecutionError
from backend.schemas.graph import GraphDefinition

logger = logging.getLogger(__name__)

router = APIRouter()


@router.websocket("/ws/execute/{graph_id}")
async def ws_execute(websocket: WebSocket, graph_id: str):
    await websocket.accept()
    db = SessionLocal()

    try:
        # Wait for first message with input_data
        first_msg = await websocket.receive_text()
        msg = json.loads(first_msg)
        input_data = msg.get("input_data", {})

        # Load graph
        graph = db.query(Graph).filter(Graph.id == graph_id).first()
        if not graph:
            await websocket.send_json({"type": "error", "message": "Graph not found"})
            await websocket.close()
            return

        definition = GraphDefinition.model_validate(graph.definition)

        # Create run
        run = ExecutionRun(
            id=str(uuid.uuid4()),
            graph_id=graph_id,
            status="running",
            input_data=input_data,
            started_at=datetime.now(timezone.utc),
        )
        db.add(run)
        db.commit()

        await websocket.send_json({"type": "execution_started", "run_id": run.id})

        ctx = ExecutionContext(input_data)
        executor = DAGExecutor(definition, ctx, db, run)

        async for event in executor.execute():
            event_type = event.get("event", "node_status")
            data = event.get("data", event)
            await websocket.send_json({"type": event_type, **data})

    except WebSocketDisconnect:
        logger.info("WebSocket disconnected for graph %s", graph_id)
    except PauseExecutionError as e:
        # Human input node paused execution
        await websocket.send_json({
            "type": "waiting_for_input",
            "node_id": e.node_id,
            "prompt_message": e.prompt_message,
        })
        try:
            response = await websocket.receive_text()
            resp_data = json.loads(response)
            user_input = resp_data.get("user_input", "")
            # Store the user input as the node's output
            ctx.set_output(e.node_id, {"output": user_input, "paused": False})
            await websocket.send_json({
                "type": "input_received",
                "node_id": e.node_id,
            })
        except WebSocketDisconnect:
            logger.info("WebSocket disconnected during human input")
    except Exception as e:
        logger.error("WebSocket execution error: %s", e)
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass
    finally:
        db.close()
        try:
            await websocket.close()
        except Exception:
            pass
