from datetime import datetime

from pydantic import BaseModel, Field


class NodeConfig(BaseModel):
    model: str = "claude-sonnet-4-20250514"
    system_prompt: str = ""
    user_prompt_template: str = ""
    temperature: float = 1.0
    max_tokens: int = 4096


class NodeSchema(BaseModel):
    id: str
    type: str  # "llm_query", "input", "output", "tool"
    label: str
    position_x: float = 0
    position_y: float = 0
    config: dict = Field(default_factory=dict)


class EdgeSchema(BaseModel):
    id: str
    source: str
    source_handle: str = "output"
    target: str
    target_handle: str = "input"
    label: str | None = None


class GraphDefinition(BaseModel):
    nodes: list[NodeSchema] = Field(default_factory=list)
    edges: list[EdgeSchema] = Field(default_factory=list)
    variables: dict = Field(default_factory=dict)


class GraphCreate(BaseModel):
    name: str
    description: str | None = None
    definition: GraphDefinition = Field(default_factory=GraphDefinition)


class GraphUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    definition: GraphDefinition | None = None


class GraphRead(BaseModel):
    id: str
    name: str
    description: str | None
    definition: GraphDefinition
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
