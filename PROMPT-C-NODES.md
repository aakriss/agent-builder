You are building ADDITIONAL NODE TYPES for a visual agent builder at C:\Users\aaron\agent-builder\

## What already exists
The backend Phase 1 is complete. Before writing code, READ these files:
- backend/nodes/base.py — BaseNode ABC (you MUST inherit from this)
- backend/nodes/llm_query.py — Working reference implementation
- backend/engine/context.py — ExecutionContext (set_output, get_output, get_upstream_text)
- backend/schemas/node_types.py — NODE_TYPE_REGISTRY and existing config schemas

## What other instances are building IN PARALLEL (do NOT touch these files)
- Instance A is building the entire frontend/ directory
- Instance B is building backend/engine/executor.py, backend/engine/resolver.py, and modifying backend/api/execution.py for SSE streaming

## Your scope — ONLY create/modify these files:
- backend/nodes/tool_function.py (NEW)
- backend/nodes/conditional.py (NEW)
- backend/nodes/loop.py (NEW)
- backend/nodes/input_output.py (NEW)
- backend/nodes/human_input.py (NEW)
- backend/nodes/subgraph.py (NEW)
- backend/nodes/__init__.py (update exports)
- backend/schemas/node_types.py (add config schemas and registry entries for new types)

### DO NOT modify:
- backend/nodes/base.py (shared contract — do not change)
- backend/nodes/llm_query.py (already working)
- backend/engine/* (Instance B owns these)
- backend/api/* (Instance B owns execution.py)
- frontend/* (Instance A owns this)
- backend/models/*, backend/schemas/graph.py, backend/schemas/execution.py

### Every node MUST follow this pattern (read llm_query.py as reference):

```python
from backend.nodes.base import BaseNode
from backend.engine.context import ExecutionContext

class MyNode(BaseNode):
    node_type = "my_type"
    display_name = "My Node"

    async def execute(self, config: dict, context: ExecutionContext) -> dict:
        # Do work using config values and context
        # Return a dict with at minimum {"output": "..."}
        return {"output": result}
```

### Node implementations:

#### 1. tool_function.py — ToolFunctionNode
- Executes Python code from config["code"] string
- Use subprocess or RestrictedPython for sandboxing
- Pass upstream inputs as variables available in the code
- Config: code (str), timeout_seconds (int, default 30)
- Capture stdout + return value as output
- Handle errors gracefully (return error in output dict, don't crash)

#### 2. conditional.py — ConditionalNode
- Evaluates a condition and routes to different output handles
- Config: condition_type (enum: "contains", "regex", "python_expression", "llm_judge"), condition_value (str)
- For "contains": check if upstream output contains condition_value
- For "regex": re.search(condition_value, upstream_text)
- For "python_expression": eval() with upstream text as variable (sandboxed)
- For "llm_judge": call Claude to evaluate (use claude_client.call_claude)
- Return: {"output": upstream_text, "branch": "true" or "false"}
- Output handles: ["true", "false"] (Instance B's executor will route based on "branch")

#### 3. loop.py — LoopNode
- Config: loop_type (enum: "for_each", "while", "map"), max_iterations (int, default 10), items_expression (str for for_each), condition_expression (str for while)
- For "for_each": split upstream text by newline or JSON array, execute body per item
- For "while": re-execute body until condition is false or max_iterations hit
- For "map": like for_each but collect all results
- Return: {"output": combined_results, "iterations": count}
- Note: The actual sub-DAG execution of the loop body will be handled by Instance B's executor. This node just manages the iteration logic and provides items/conditions.

#### 4. input_output.py — InputNode and OutputNode
- InputNode: reads from context.input_data[config["variable_name"]], returns {"output": value}
- OutputNode: takes upstream text, stores as the graph's output, returns {"output": upstream_text}
- These replace the inline handling currently in api/execution.py
- Config schemas already partially exist in node_types.py — flesh them out

#### 5. human_input.py — HumanInputNode (Phase 3 stub)
- Config: prompt_message (str), timeout_seconds (int, default 300)
- For now: implement as a stub that raises a special PauseExecutionError or returns a sentinel
- Add a TODO comment explaining that Instance B's executor will catch this and pause via WebSocket
- Return: {"output": user_response, "paused": True}

#### 6. subgraph.py — SubgraphNode (Phase 4 stub)
- Config: subgraph_id (str — UUID of another saved graph), input_mapping (dict)
- For now: implement as a stub that loads the referenced graph definition from DB and returns a placeholder
- Add a TODO comment for full recursive execution integration with Instance B's executor
- Will need a db session — accept it via context or config

### Updating schemas/node_types.py
For EACH new node, add:
1. A Pydantic config schema class (e.g., ToolFunctionConfig, ConditionalConfig, LoopConfig)
2. A registry entry in NODE_TYPE_REGISTRY with:
   - display_name, shape ("rectangle" for all non-LLM nodes)
   - config_schema: the Pydantic class
   - input_handles: list of handle names
   - output_handles: list of handle names (conditional gets ["true", "false"])
   - color: unique accent color per type

### Update backend/nodes/__init__.py
Export all node classes and provide a NODE_CLASSES dict mapping type string → class:
```python
NODE_CLASSES = {
    "llm_query": LLMQueryNode,
    "tool_function": ToolFunctionNode,
    "conditional": ConditionalNode,
    "loop": LoopNode,
    "input": InputNode,
    "output": OutputNode,
    "human_input": HumanInputNode,
    "subgraph": SubgraphNode,
}
```
This dict will be imported by Instance B's executor for node dispatch.