from datetime import datetime

from pydantic import BaseModel


class ExecutionRequest(BaseModel):
    input_data: dict = {}


class ExecutionStepRead(BaseModel):
    id: str
    node_id: str
    status: str
    input_data: dict
    output_data: dict | None
    started_at: datetime | None
    completed_at: datetime | None
    token_usage: dict | None
    error: str | None
    duration_ms: int | None

    model_config = {"from_attributes": True}


class ExecutionRunRead(BaseModel):
    id: str
    graph_id: str
    parent_run_id: str | None = None
    status: str
    input_data: dict
    output_data: dict | None
    started_at: datetime
    completed_at: datetime | None
    error: str | None

    model_config = {"from_attributes": True}
