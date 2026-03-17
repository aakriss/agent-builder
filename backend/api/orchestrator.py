import logging

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.database import get_db
from backend.models.execution import ExecutionRun, ExecutionStep
from backend.models.graph import Graph
from backend.schemas.orchestrator import OrchestratorRunRead

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/orchestrator", tags=["orchestrator"])


def _build_run(run: ExecutionRun, graph_name: str, total_steps: int, completed_steps: int, children: list) -> OrchestratorRunRead:
    return OrchestratorRunRead(
        id=run.id,
        graph_id=run.graph_id,
        graph_name=graph_name,
        parent_run_id=run.parent_run_id,
        status=run.status,
        input_data=run.input_data or {},
        output_data=run.output_data,
        started_at=run.started_at,
        completed_at=run.completed_at,
        error=run.error,
        total_steps=total_steps,
        completed_steps=completed_steps,
        children=children,
    )


def _get_step_counts(db: Session, run_id: str) -> tuple[int, int]:
    """Return (total_steps, completed_steps) for a run."""
    rows = (
        db.query(ExecutionStep.status, func.count())
        .filter(ExecutionStep.run_id == run_id)
        .group_by(ExecutionStep.status)
        .all()
    )
    total = sum(c for _, c in rows)
    completed = sum(c for s, c in rows if s in ("completed", "skipped"))
    return total, completed


def _build_tree(db: Session, run: ExecutionRun, graph_names: dict[str, str]) -> OrchestratorRunRead:
    """Recursively build the execution tree for a run."""
    total, completed = _get_step_counts(db, run.id)
    child_runs = db.query(ExecutionRun).filter(ExecutionRun.parent_run_id == run.id).all()
    children = [_build_tree(db, child, graph_names) for child in child_runs]
    name = graph_names.get(run.graph_id, "Unknown")
    return _build_run(run, name, total, completed, children)


@router.get("/runs", response_model=list[OrchestratorRunRead])
def get_all_runs(
    status: str | None = Query(None, description="Filter by status: running, completed, failed"),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """Return all top-level runs (no parent) with their children tree."""
    query = db.query(ExecutionRun).filter(ExecutionRun.parent_run_id.is_(None))
    if status:
        query = query.filter(ExecutionRun.status == status)
    runs = query.order_by(ExecutionRun.started_at.desc()).limit(limit).all()

    # Preload graph names
    graph_ids = set()
    for run in runs:
        graph_ids.add(run.graph_id)
    # Also get child graph IDs
    all_child_runs = db.query(ExecutionRun).filter(ExecutionRun.parent_run_id.isnot(None)).all()
    for cr in all_child_runs:
        graph_ids.add(cr.graph_id)

    graphs = db.query(Graph.id, Graph.name).filter(Graph.id.in_(graph_ids)).all()
    graph_names = {g.id: g.name for g in graphs}

    return [_build_tree(db, run, graph_names) for run in runs]


@router.get("/tree/{run_id}", response_model=OrchestratorRunRead)
def get_execution_tree(run_id: str, db: Session = Depends(get_db)):
    """Return the full execution tree for a specific run."""
    run = db.query(ExecutionRun).filter(ExecutionRun.id == run_id).first()
    if not run:
        from fastapi import HTTPException
        raise HTTPException(404, "Run not found")

    # Walk up to find root
    root = run
    while root.parent_run_id:
        parent = db.query(ExecutionRun).filter(ExecutionRun.id == root.parent_run_id).first()
        if not parent:
            break
        root = parent

    # Collect all graph IDs in tree
    all_runs = db.query(ExecutionRun).all()
    graph_ids = {r.graph_id for r in all_runs}
    graphs = db.query(Graph.id, Graph.name).filter(Graph.id.in_(graph_ids)).all()
    graph_names = {g.id: g.name for g in graphs}

    return _build_tree(db, root, graph_names)
