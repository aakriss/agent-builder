from datetime import datetime

from pydantic import BaseModel


class LastExecution(BaseModel):
    status: str
    started_at: datetime
    completed_at: datetime | None = None


class AgentSummary(BaseModel):
    id: str
    name: str
    description: str | None = None
    node_count: int
    edge_count: int
    capabilities: list[str]
    last_execution: LastExecution | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
