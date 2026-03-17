You are building the EXECUTION ENGINE for a visual agent builder at C:\Users\aaron\agent-builder\

## What already exists
The backend Phase 1 is complete. Before writing code, READ these files to understand the existing contracts:
- backend/nodes/base.py — BaseNode ABC with async execute(config, context)
- backend/nodes/llm_query.py — Working LLM node implementation (use as reference)
- backend/engine/context.py — ExecutionContext (node_outputs, set_output, get_output, get_upstream_text)
- backend/schemas/graph.py — GraphDefinition, NodeSchema, EdgeSchema
- backend/schemas/execution.py — ExecutionRunRead, ExecutionStepRead
- backend/api/execution.py — Current synchronous execution endpoint
- backend/models/execution.py — ExecutionRun, ExecutionStep ORM models
- backend/services/claude_client.py — call_claude() wrapper
- backend/database.py — get_db session dependency

## What other instances are building IN PARALLEL (do NOT touch these files)
- Instance A is building the entire frontend/ directory
- Instance C is adding new node types in backend/nodes/ (tool_function.py, conditional.py, loop.py, etc.) and updating backend/schemas/node_types.py

## Your scope — ONLY modify these files:
- backend/engine/executor.py (currently a placeholder — replace entirely)
- backend/engine/resolver.py (currently a placeholder — replace entirely)
- backend/api/execution.py (upgrade to support SSE streaming alongside current sync endpoint)
- backend/engine/__init__.py (if needed for exports)

### DO NOT modify:
- backend/nodes/* (Instance C owns these)
- backend/schemas/node_types.py (Instance C owns this)
- frontend/* (Instance A owns this)
- backend/models/*, backend/schemas/graph.py, backend/schemas/execution.py, backend/database.py, backend/config.py, backend/main.py

### executor.py — DAG Executor
Build a full DAG execution engine:

1. Parse GraphDefinition into a dependency graph using edges
2. Use graphlib.TopologicalSorter for execution ordering
3. Use asyncio for parallel dispatch — nodes with all dependencies met run concurrently
4. For each node:
   - Look up node type and get the corresponding node class (import from backend.nodes)
   - Create ExecutionStep record (status: "running")
   - Call resolver to interpolate the node's config templates
   - Call node.execute(resolved_config, context)
   - Store output in ExecutionContext
   - Update ExecutionStep (status: "completed" or "failed", output_data, duration_ms, token_usage)
   - Yield an SSE event dict: {node_id, status, output_preview, duration_ms}
5. Handle errors: if a node fails, mark all downstream nodes as "skipped", continue independent branches
6. Return final ExecutionRun result

Key class:
```python
class DAGExecutor:
    def __init__(self, graph_definition: GraphDefinition, execution_context: ExecutionContext, db_session):
        ...

    async def execute(self) -> AsyncGenerator[dict, None]:
        """Yields SSE event dicts as nodes complete."""
        ...
```

### resolver.py — Template Variable Resolution
Use Jinja2 to resolve template variables in node configs before execution:

```python
class TemplateResolver:
    def __init__(self, context: ExecutionContext):
        ...

    def resolve(self, config: dict) -> dict:
        """Walk all string values in config dict, render Jinja2 templates.
        Available variables: nodes.<node_id>.output, input.<var_name>"""
        ...
```

Variable syntax: {{ nodes.abc123.output }} or {{ input.query }}

### backend/api/execution.py — SSE Streaming Endpoint
Add a NEW endpoint alongside the existing one:
- POST /api/execute/{graph_id} — keep existing synchronous behavior (but refactor to use DAGExecutor internally)
- GET /api/execute/{graph_id}/stream — SSE endpoint using sse-starlette's EventSourceResponse
  - Accepts input_data as query params or from a prior POST
  - Yields events: {"event": "node_status", "data": {"node_id": "...", "status": "running"}}
  - Final event: {"event": "execution_complete", "data": {run_id, status, output_data}}

Use sse-starlette (already in dependencies):
```python
from sse_starlette.sse import EventSourceResponse
```

### Node discovery
To find node implementations, use a simple registry pattern:
```python
from backend.nodes.llm_query import LLMQueryNode
# Instance C is adding more, so also support dynamic import or a dict:
NODE_CLASSES = {"llm_query": LLMQueryNode}
# Add a helper that falls back gracefully for unknown types
```

### Important
- executor.py and resolver.py are currently empty placeholders — overwrite them completely
- ExecutionContext already handles state — use it, don't replace it
- The existing synchronous execution logic in api/execution.py should be replaced by calls to DAGExecutor
- Loops (added by Instance C) will be sub-DAGs — for now, just handle flat DAGs. Add a comment noting where loop handling will be inserted.