from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.graph import Graph
from backend.models.graph_version import GraphVersion
from backend.models.user import User
from backend.api.auth import get_current_user
from backend.schemas.graph import GraphCreate, GraphUpdate, GraphRead, GraphDefinition

router = APIRouter(prefix="/graphs", tags=["graphs"])


class GraphVersionRead(BaseModel):
    id: str
    graph_id: str
    version_number: int
    definition: dict
    created_at: datetime

    model_config = {"from_attributes": True}


@router.get("/", response_model=list[GraphRead])
def list_graphs(
    db: Session = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    query = db.query(Graph)
    if user:
        query = query.filter((Graph.user_id == user.id) | (Graph.user_id == None))
    return query.order_by(Graph.updated_at.desc()).all()


@router.get("/{graph_id}", response_model=GraphRead)
def get_graph(graph_id: str, db: Session = Depends(get_db)):
    graph = db.query(Graph).filter(Graph.id == graph_id).first()
    if not graph:
        raise HTTPException(status_code=404, detail="Graph not found")
    return graph


@router.post("/", response_model=GraphRead)
def create_graph(
    data: GraphCreate,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    graph = Graph(
        name=data.name,
        description=data.description,
        definition=data.definition.model_dump(),
        user_id=user.id if user else None,
    )
    db.add(graph)
    db.commit()
    db.refresh(graph)
    return graph


@router.put("/{graph_id}", response_model=GraphRead)
def update_graph(graph_id: str, data: GraphUpdate, db: Session = Depends(get_db)):
    graph = db.query(Graph).filter(Graph.id == graph_id).first()
    if not graph:
        raise HTTPException(status_code=404, detail="Graph not found")

    if data.name is not None:
        graph.name = data.name
    if data.description is not None:
        graph.description = data.description
    if data.definition is not None:
        # Auto-version: save current definition before overwriting
        max_version = (
            db.query(func.coalesce(func.max(GraphVersion.version_number), 0))
            .filter(GraphVersion.graph_id == graph_id)
            .scalar()
        )
        version = GraphVersion(
            graph_id=graph_id,
            version_number=max_version + 1,
            definition=graph.definition,
        )
        db.add(version)
        graph.definition = data.definition.model_dump()

    db.commit()
    db.refresh(graph)
    return graph


@router.delete("/{graph_id}")
def delete_graph(graph_id: str, db: Session = Depends(get_db)):
    graph = db.query(Graph).filter(Graph.id == graph_id).first()
    if not graph:
        raise HTTPException(status_code=404, detail="Graph not found")
    # Delete versions
    db.query(GraphVersion).filter(GraphVersion.graph_id == graph_id).delete()
    db.delete(graph)
    db.commit()
    return {"ok": True}


# --- Versioning endpoints ---

@router.get("/{graph_id}/versions", response_model=list[GraphVersionRead])
def list_versions(graph_id: str, db: Session = Depends(get_db)):
    graph = db.query(Graph).filter(Graph.id == graph_id).first()
    if not graph:
        raise HTTPException(status_code=404, detail="Graph not found")
    return (
        db.query(GraphVersion)
        .filter(GraphVersion.graph_id == graph_id)
        .order_by(GraphVersion.version_number.desc())
        .all()
    )


@router.post("/{graph_id}/restore/{version_number}", response_model=GraphRead)
def restore_version(graph_id: str, version_number: int, db: Session = Depends(get_db)):
    graph = db.query(Graph).filter(Graph.id == graph_id).first()
    if not graph:
        raise HTTPException(status_code=404, detail="Graph not found")

    version = (
        db.query(GraphVersion)
        .filter(GraphVersion.graph_id == graph_id, GraphVersion.version_number == version_number)
        .first()
    )
    if not version:
        raise HTTPException(status_code=404, detail="Version not found")

    # Save current as new version before restoring
    max_version = (
        db.query(func.coalesce(func.max(GraphVersion.version_number), 0))
        .filter(GraphVersion.graph_id == graph_id)
        .scalar()
    )
    backup = GraphVersion(
        graph_id=graph_id,
        version_number=max_version + 1,
        definition=graph.definition,
    )
    db.add(backup)

    graph.definition = version.definition
    db.commit()
    db.refresh(graph)
    return graph


# --- Export/Import endpoints ---

@router.get("/{graph_id}/export")
def export_graph(graph_id: str, db: Session = Depends(get_db)):
    graph = db.query(Graph).filter(Graph.id == graph_id).first()
    if not graph:
        raise HTTPException(status_code=404, detail="Graph not found")
    return {
        "name": graph.name,
        "description": graph.description,
        "definition": graph.definition,
        "exported_at": graph.updated_at.isoformat() if graph.updated_at else None,
    }


class ImportRequest(BaseModel):
    name: str
    description: str | None = None
    definition: dict


@router.post("/import", response_model=GraphRead)
def import_graph(
    data: ImportRequest,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    definition = GraphDefinition.model_validate(data.definition)
    graph = Graph(
        name=data.name,
        description=data.description,
        definition=definition.model_dump(),
        user_id=user.id if user else None,
    )
    db.add(graph)
    db.commit()
    db.refresh(graph)
    return graph
