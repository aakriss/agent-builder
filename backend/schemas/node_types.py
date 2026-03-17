from enum import Enum
from typing import Literal

from pydantic import BaseModel


class LLMQueryConfig(BaseModel):
    model: str = "claude-sonnet-4-20250514"
    system_prompt: str = ""
    user_prompt_template: str = ""
    temperature: float = 1.0
    max_tokens: int = 4096


class InputNodeConfig(BaseModel):
    variable_name: str = "input"
    description: str = ""


class OutputNodeConfig(BaseModel):
    pass


class ToolFunctionConfig(BaseModel):
    code: str = ""
    timeout_seconds: int = 30


class ConditionType(str, Enum):
    contains = "contains"
    regex = "regex"
    python_expression = "python_expression"
    llm_judge = "llm_judge"


class ConditionalConfig(BaseModel):
    condition_type: ConditionType = ConditionType.contains
    condition_value: str = ""


class LoopType(str, Enum):
    for_each = "for_each"
    while_ = "while"
    map = "map"


class LoopConfig(BaseModel):
    loop_type: LoopType = LoopType.for_each
    max_iterations: int = 10
    items_expression: str = ""
    condition_expression: str = ""


class HumanInputConfig(BaseModel):
    prompt_message: str = "Please provide input:"
    timeout_seconds: int = 300


class SubgraphConfig(BaseModel):
    subgraph_id: str = ""
    input_mapping: dict = {}


class KnowledgeRetrievalConfig(BaseModel):
    query_template: str = ""
    top_k: int = 5
    collection_name: str = "default"
    provider: str = "chromadb"


class NoteConfig(BaseModel):
    text: str = ""
    note_color: str = "#64748b"


class OrchestratorConfig(BaseModel):
    task_prompt_template: str = ""
    decomposition_model: str = "claude-sonnet-4-20250514"
    synthesis_model: str = "claude-sonnet-4-20250514"
    max_parallel_tasks: int = 5
    available_subgraph_ids: list[str] = []
    synthesis_prompt: str = "Synthesize the following results into a coherent response:"
    max_tokens: int = 4096


NODE_TYPE_REGISTRY = {
    "llm_query": {
        "display_name": "LLM Query",
        "shape": "circle",
        "config_schema": LLMQueryConfig,
        "input_handles": ["input"],
        "output_handles": ["output"],
        "color": "#7c3aed",
    },
    "input": {
        "display_name": "Input",
        "shape": "rectangle",
        "config_schema": InputNodeConfig,
        "input_handles": [],
        "output_handles": ["output"],
        "color": "#10b981",
    },
    "output": {
        "display_name": "Output",
        "shape": "rectangle",
        "config_schema": OutputNodeConfig,
        "input_handles": ["input"],
        "output_handles": [],
        "color": "#ef4444",
    },
    "tool_function": {
        "display_name": "Tool / Function",
        "shape": "rectangle",
        "config_schema": ToolFunctionConfig,
        "input_handles": ["input"],
        "output_handles": ["output"],
        "color": "#f59e0b",
    },
    "conditional": {
        "display_name": "Conditional",
        "shape": "rectangle",
        "config_schema": ConditionalConfig,
        "input_handles": ["input"],
        "output_handles": ["true", "false"],
        "color": "#3b82f6",
    },
    "loop": {
        "display_name": "Loop",
        "shape": "rectangle",
        "config_schema": LoopConfig,
        "input_handles": ["input"],
        "output_handles": ["output"],
        "color": "#8b5cf6",
    },
    "human_input": {
        "display_name": "Human Input",
        "shape": "rectangle",
        "config_schema": HumanInputConfig,
        "input_handles": ["input"],
        "output_handles": ["output"],
        "color": "#ec4899",
    },
    "subgraph": {
        "display_name": "Subgraph",
        "shape": "rectangle",
        "config_schema": SubgraphConfig,
        "input_handles": ["input"],
        "output_handles": ["output"],
        "color": "#06b6d4",
    },
    "knowledge_retrieval": {
        "display_name": "Knowledge Retrieval",
        "shape": "rectangle",
        "config_schema": KnowledgeRetrievalConfig,
        "input_handles": ["input"],
        "output_handles": ["output"],
        "color": "#14b8a6",
    },
    "note": {
        "display_name": "Note",
        "shape": "rectangle",
        "config_schema": NoteConfig,
        "input_handles": [],
        "output_handles": [],
        "color": "#64748b",
    },
    "orchestrator": {
        "display_name": "Orchestrator",
        "shape": "rectangle",
        "config_schema": OrchestratorConfig,
        "input_handles": ["input"],
        "output_handles": ["output"],
        "color": "#e11d48",
    },
}
