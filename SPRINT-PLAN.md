# Agent Builder — Full Sprint Plan

## Project Context
This is a visual agent builder dashboard with a React Flow frontend and FastAPI backend.
- Frontend: `frontend/` — React + TypeScript + @xyflow/react + Zustand + Vite
- Backend: `backend/` — FastAPI + SQLAlchemy + SQLite + Jinja2 templates
- Frontend runs on http://localhost:5173, backend on http://localhost:8000
- Vite proxy forwards /api -> localhost:8000
- Python: `C:\Users\aaron\AppData\Local\Programs\Python\Python312\python.exe`
- Node: `C:\Program Files\nodejs\node.exe`

## Key Files
- `backend/engine/executor.py` — DAG executor using graphlib.TopologicalSorter
- `backend/engine/resolver.py` — Jinja2 template variable resolution
- `backend/engine/context.py` — ExecutionContext (node_outputs, input_data, errors)
- `backend/nodes/` — Node type plugins (base.py, __init__.py, llm_query.py, input_output.py, conditional.py, tool_function.py, loop.py, human_input.py, subgraph.py)
- `backend/api/execution.py` — SSE streaming execution endpoints
- `backend/api/graphs.py` — CRUD endpoints for graphs
- `backend/services/claude_client.py` — Anthropic API wrapper
- `frontend/src/components/Canvas/AgentCanvas.tsx` — Main React Flow canvas
- `frontend/src/components/Nodes/` — All node UI components
- `frontend/src/components/Panels/NodeConfigPanel.tsx` — Right-side config panel
- `frontend/src/stores/graphStore.ts` — Zustand graph state
- `frontend/src/stores/executionStore.ts` — Zustand execution state
- `frontend/src/api/execution.ts` — SSE client
- `frontend/src/types/graph.ts` — TypeScript types

## Important Patterns
- All Handle components need `id="input"` / `id="output"` props for edges to connect
- Backend node execute() returns `{"output": "...", ...}` — always use "output" key
- Resolver builds `nodes.<node_id>.output` and `input.<var>` namespaces for Jinja2
- Frontend node types must match backend: llm_query, input, output, conditional, tool_function, loop, human_input, subgraph
- SSE events: `node_status` (with status field: running/completed/error/skipped), `execution_complete`
- Use `backend/nodes/base.py` BaseNode ABC for new node types
- NODE_CLASSES dict in `backend/nodes/__init__.py` registers all node types

---

## Sprint 2 — UX Polish

### 2A: Auto-Layout with Dagre
Install `@dagrejs/dagre` in frontend. Add a "Auto Layout" button to the canvas toolbar that:
1. Builds a dagre graph from current nodes and edges
2. Computes layout with rankdir='TB', nodesep=80, ranksep=100
3. Updates all node positions via graphStore
4. Fits the view after layout

Add the button near the top of AgentCanvas, styled consistently with existing UI.

### 2B: Node Output Preview Panel
After execution, clicking a node should show its output in a panel:
1. Add an `selectedNodeOutput` field to executionStore
2. When a node is clicked during/after execution, look up its output from nodeOutputs map
3. Show a slide-out panel (bottom or right) with:
   - Node ID and type header
   - Status badge (running/completed/error)
   - Output content in a scrollable pre/code block
   - Token usage if available (for LLM nodes)
   - Timestamp
4. Panel should be dismissible

### 2C: Undo/Redo for Canvas
Add undo/redo to graphStore:
1. Maintain a history stack of graph states (nodes + edges snapshots)
2. Push to history on: add node, delete node, add edge, delete edge, move node (debounced)
3. Add undo() and redo() actions to the store
4. Add Ctrl+Z / Ctrl+Shift+Z keyboard shortcuts
5. Add undo/redo buttons to canvas toolbar
6. Cap history at 50 entries

---

## Sprint 3 — Real-time & Interaction

### 3A: WebSocket Execution Streaming
Replace SSE with WebSocket for bidirectional communication:
1. Backend: Add WebSocket endpoint at `/ws/execute/{graph_id}`
   - Accept connection, receive input_data as first message
   - Run DAG executor, send JSON messages for each node status update
   - For human_input nodes, send a "waiting_for_input" message and wait for client response
   - Send execution_complete when done
2. Frontend: Replace SSE client in execution.ts with WebSocket
   - Update executionStore to handle WebSocket messages
   - Add UI for human-in-the-loop: when waiting_for_input received, show a modal/dialog for user to provide input
   - Send user's input back via WebSocket
3. Keep SSE endpoint as fallback but make WebSocket the default

### 3B: Live Token Streaming
Stream LLM output tokens in real-time:
1. Backend: Add `stream=True` option to claude_client.py call_claude()
   - When streaming, yield each text chunk
   - In executor, if WebSocket is available, forward chunks as `token_stream` events
2. Frontend: In the node output preview panel, show tokens appearing in real-time
   - Append each token to the display as it arrives
   - Show a typing indicator while streaming

### 3C: Execution History Panel
Add a panel showing past execution runs:
1. Backend: execution runs are already stored in DB. Add GET `/api/executions/{graph_id}/history` endpoint returning list of runs with: id, status, started_at, completed_at, node count, error count
2. Frontend: Add an "Execution History" tab/panel in the sidebar
   - List past runs with status badges and timestamps
   - Click a run to load its node outputs and replay the status highlighting on the canvas
   - Show run duration

---

## Sprint 4 — Advanced Nodes

### 4A: Loop Node Execution
Make the loop node actually work:
1. Backend `backend/nodes/loop.py`: Implement execute() that:
   - Reads config: max_iterations, loop_condition (jinja2 expression), loop_body_nodes (list of node IDs to re-execute)
   - On each iteration, re-runs the body nodes via the executor
   - Checks loop_condition after each iteration
   - Stops when condition is false or max_iterations reached
   - Returns: {"output": "final iteration result", "iterations": N}
2. Update executor.py to handle loop nodes specially — they need to re-trigger sub-sections of the DAG
3. Frontend: Update LoopNode.tsx to show iteration count during execution

### 4B: Subgraph Node
Allow nesting graphs inside graphs:
1. Backend `backend/nodes/subgraph.py`: Implement execute() that:
   - Reads config: graph_id (reference to another saved graph)
   - Loads that graph's definition from DB
   - Creates a new DAGExecutor for the sub-graph
   - Passes the subgraph node's input as the sub-graph's input_data
   - Returns the sub-graph's final output
2. Frontend: SubgraphNode should show a thumbnail/preview of the nested graph
   - Config panel lets you pick from existing graphs via dropdown
   - Double-click to navigate into the subgraph

### 4C: Tool Function Node with Real Tools
Make tool_function nodes actually call tools:
1. Backend: Create `backend/services/tools.py` with implementations:
   - `web_search(query)` — use a free search API or scraping
   - `python_exec(code)` — sandboxed exec() with restricted builtins
   - `http_request(method, url, headers, body)` — generic HTTP client
2. Update `backend/nodes/tool_function.py` to:
   - Read config.tool_name and config.tool_params
   - Dispatch to the appropriate tool implementation
   - Return {"output": result, "tool": tool_name}
3. Frontend: ToolNode config panel should have a tool picker dropdown and dynamic param fields per tool

---

## Sprint 5 — Production Hardening

### 5A: Auth + Multi-User
1. Backend: Add simple JWT auth
   - `backend/api/auth.py` with register/login endpoints
   - User model in DB (id, email, hashed_password)
   - Protect all graph/execution endpoints with auth dependency
   - Graphs belong to users (add user_id FK)
2. Frontend: Add login/register pages
   - Store JWT in localStorage
   - Add auth header to API client
   - Redirect to login if 401

### 5B: Graph Versioning
1. Backend: Add GraphVersion model (graph_id, version_number, definition JSON, created_at)
   - Auto-create version on each graph save
   - Add GET `/api/graphs/{id}/versions` endpoint
   - Add POST `/api/graphs/{id}/restore/{version}` endpoint
2. Frontend: Add "Version History" in graph editor
   - Show list of versions with timestamps
   - Click to preview, button to restore

### 5C: Export/Import
1. Backend: Add endpoints:
   - GET `/api/graphs/{id}/export` — returns full graph JSON
   - POST `/api/graphs/import` — creates graph from JSON
2. Frontend: Add Export/Import buttons
   - Export downloads a .json file
   - Import accepts file upload, creates new graph
