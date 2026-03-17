import json
import logging
import traceback
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sse_starlette.sse import EventSourceResponse

logger = logging.getLogger(__name__)

from backend.database import get_db
from backend.engine.context import ExecutionContext
from backend.engine.executor import DAGExecutor
from backend.models.graph import Graph
from backend.models.execution import ExecutionRun
from backend.schemas.execution import ExecutionRequest, ExecutionRunRead
from backend.schemas.graph import GraphDefinition

router = APIRouter(prefix="/execute", tags=["execution"])


@router.get("/history/{graph_id}", response_model=list[ExecutionRunRead])
def get_execution_history(graph_id: str, db: Session = Depends(get_db)):
    """Return past execution runs for a graph."""
    runs = (
        db.query(ExecutionRun)
        .filter(ExecutionRun.graph_id == graph_id)
        .order_by(ExecutionRun.started_at.desc())
        .limit(50)
        .all()
    )
    return runs


def _load_graph(graph_id: str, db: Session) -> tuple[Graph, GraphDefinition]:
    graph = db.query(Graph).filter(Graph.id == graph_id).first()
    if not graph:
        raise HTTPException(status_code=404, detail="Graph not found")
    definition = GraphDefinition.model_validate(graph.definition)
    return graph, definition


def _create_run(graph_id: str, input_data: dict, db: Session) -> ExecutionRun:
    run = ExecutionRun(
        id=str(uuid.uuid4()),
        graph_id=graph_id,
        status="running",
        input_data=input_data,
        started_at=datetime.now(timezone.utc),
    )
    db.add(run)
    db.commit()
    return run


@router.post("/{graph_id}", response_model=ExecutionRunRead)
async def execute_graph(graph_id: str, req: ExecutionRequest, db: Session = Depends(get_db)):
    """Synchronous execution — runs the full DAG and returns the final result."""
    try:
        graph, definition = _load_graph(graph_id, db)
        run = _create_run(graph_id, req.input_data, db)
        ctx = ExecutionContext(req.input_data)

        executor = DAGExecutor(definition, ctx, db, run)

        # Consume the entire async generator to completion
        async for _ in executor.execute():
            pass

        db.refresh(run)
        return run
    except Exception as e:
        logger.error("Execution failed: %s\n%s", e, traceback.format_exc())
        raise


@router.get("/{graph_id}/stream")
async def execute_graph_stream(graph_id: str, db: Session = Depends(get_db)):
    """SSE streaming endpoint — yields events as each node completes."""
    graph, definition = _load_graph(graph_id, db)
    # Input data can be passed as a JSON query param or defaults to empty
    run = _create_run(graph_id, {}, db)
    ctx = ExecutionContext({})

    executor = DAGExecutor(definition, ctx, db, run)

    async def event_generator():
        async for event in executor.execute():
            yield {
                "event": event.get("event", "node_status"),
                "data": json.dumps(event.get("data", event)),
            }

    return EventSourceResponse(event_generator())


@router.post("/{graph_id}/stream")
async def execute_graph_stream_post(
    graph_id: str, req: ExecutionRequest, db: Session = Depends(get_db)
):
    """SSE streaming endpoint (POST) — accepts input_data in request body."""
    graph, definition = _load_graph(graph_id, db)
    run = _create_run(graph_id, req.input_data, db)
    ctx = ExecutionContext(req.input_data)

    executor = DAGExecutor(definition, ctx, db, run)

    async def event_generator():
        async for event in executor.execute():
            yield {
                "event": event.get("event", "node_status"),
                "data": json.dumps(event.get("data", event)),
            }

    return EventSourceResponse(event_generator())
