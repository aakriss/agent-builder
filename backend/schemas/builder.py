from pydantic import BaseModel

from backend.schemas.graph import GraphDefinition


class BuilderMessage(BaseModel):
    role: str  # "user" or "assistant"
    content: str


class BuilderRequest(BaseModel):
    messages: list[BuilderMessage]
    graph_state: GraphDefinition | None = None


class GraphOperation(BaseModel):
    tool: str
    params: dict


class BuilderResponse(BaseModel):
    type: str  # "plan", "operations", "message"
    text: str | None = None
    operations: list[GraphOperation] | None = None
