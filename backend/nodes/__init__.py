from backend.nodes.llm_query import LLMQueryNode
from backend.nodes.tool_function import ToolFunctionNode
from backend.nodes.conditional import ConditionalNode
from backend.nodes.loop import LoopNode
from backend.nodes.input_output import InputNode, OutputNode
from backend.nodes.human_input import HumanInputNode, PauseExecutionError
from backend.nodes.subgraph import SubgraphNode
from backend.nodes.knowledge_retrieval import KnowledgeRetrievalNode
from backend.nodes.note import NoteNode
from backend.nodes.orchestrator import OrchestratorNode

NODE_CLASSES = {
    "llm_query": LLMQueryNode,
    "tool_function": ToolFunctionNode,
    "conditional": ConditionalNode,
    "loop": LoopNode,
    "input": InputNode,
    "output": OutputNode,
    "human_input": HumanInputNode,
    "subgraph": SubgraphNode,
    "knowledge_retrieval": KnowledgeRetrievalNode,
    "note": NoteNode,
    "orchestrator": OrchestratorNode,
}

__all__ = [
    "NODE_CLASSES",
    "LLMQueryNode",
    "ToolFunctionNode",
    "ConditionalNode",
    "LoopNode",
    "InputNode",
    "OutputNode",
    "HumanInputNode",
    "PauseExecutionError",
    "SubgraphNode",
    "KnowledgeRetrievalNode",
    "NoteNode",
    "OrchestratorNode",
]
