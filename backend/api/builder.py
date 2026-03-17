import logging
import traceback

from fastapi import APIRouter

from backend.schemas.builder import BuilderRequest, BuilderResponse, GraphOperation
from backend.services.graph_builder_agent import run_graph_builder

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/builder", tags=["builder"])


@router.post("/chat", response_model=BuilderResponse)
async def builder_chat(req: BuilderRequest):
    """Chat with the graph builder agent. Returns a plan or operations."""
    try:
        messages = [{"role": m.role, "content": m.content} for m in req.messages]
        result = run_graph_builder(messages, req.graph_state)

        return BuilderResponse(
            type=result["type"],
            text=result.get("text"),
            operations=[
                GraphOperation(tool=op["tool"], params=op["params"])
                for op in (result.get("operations") or [])
            ] if result.get("operations") else None,
        )
    except Exception as e:
        logger.error("Builder chat error: %s\n%s", e, traceback.format_exc())
        return BuilderResponse(
            type="message",
            text=f"Error: {e}",
            operations=None,
        )
