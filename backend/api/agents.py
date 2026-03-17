from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.graph import Graph
from backend.models.execution import ExecutionRun
from backend.schemas.agents import AgentSummary, LastExecution

router = APIRouter(prefix="/agents", tags=["agents"])

CAPABILITY_MAP = {
    "llm_query": "LLM Reasoning",
    "tool_function": "Code Execution",
    "knowledge_retrieval": "Knowledge Retrieval",
    "subgraph": "Sub-agent Delegation",
    "orchestrator": "Task Orchestration",
    "human_input": "Human-in-the-Loop",
    "conditional": "Conditional Logic",
    "loop": "Iteration",
}


@router.get("/", response_model=list[AgentSummary])
def list_agents(db: Session = Depends(get_db)):
    graphs = db.query(Graph).order_by(Graph.updated_at.desc()).all()
    result = []
    for g in graphs:
        definition = g.definition or {}
        nodes = definition.get("nodes", [])
        edges = definition.get("edges", [])

        # Derive capabilities from node types
        node_types = {n.get("type") for n in nodes if n.get("type")}
        capabilities = [
            CAPABILITY_MAP[nt]
            for nt in node_types
            if nt in CAPABILITY_MAP
        ]

        # Get last execution
        last_run = (
            db.query(ExecutionRun)
            .filter(ExecutionRun.graph_id == g.id)
            .order_by(ExecutionRun.started_at.desc())
            .first()
        )
        last_execution = None
        if last_run:
            last_execution = LastExecution(
                status=last_run.status,
                started_at=last_run.started_at,
                completed_at=last_run.completed_at,
            )

        result.append(AgentSummary(
            id=g.id,
            name=g.name,
            description=g.description,
            node_count=len(nodes),
            edge_count=len(edges),
            capabilities=capabilities,
            last_execution=last_execution,
            created_at=g.created_at,
            updated_at=g.updated_at,
        ))
    return result
