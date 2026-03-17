from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class OrchestratorRunRead(BaseModel):
    id: str
    graph_id: str
    graph_name: str
    parent_run_id: str | None = None
    status: str
    input_data: dict
    output_data: dict | None = None
    started_at: datetime
    completed_at: datetime | None = None
    error: str | None = None
    total_steps: int = 0
    completed_steps: int = 0
    children: list[OrchestratorRunRead] = []

    model_config = {"from_attributes": True}
