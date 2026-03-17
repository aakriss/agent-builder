You are building the FRONTEND for a visual agent builder dashboard at C:\Users\aaron\agent-builder\frontend\

## What already exists
The backend is fully built at C:\Users\aaron\agent-builder\backend\. Before writing any code, READ these files to understand the API contracts you're building against:
- backend/api/graphs.py — CRUD endpoints (GET/POST/PUT/DELETE /api/graphs/)
- backend/api/execution.py — POST /api/execute/{graph_id}
- backend/schemas/graph.py — GraphDefinition, NodeSchema, EdgeSchema
- backend/schemas/execution.py — ExecutionRequest, ExecutionRunRead, ExecutionStepRead
- backend/schemas/node_types.py — NODE_TYPE_REGISTRY with shapes, config schemas, handles

## What other instances are building IN PARALLEL (do NOT touch these files)
- Instance B is building the execution engine (backend/engine/executor.py, resolver.py) and upgrading backend/api/execution.py to support SSE streaming
- Instance C is adding new node types in backend/nodes/ and updating backend/schemas/node_types.py

## Your scope — ONLY create/modify files under frontend/
Tech stack: React 18 + Vite + TypeScript + @xyflow/react (React Flow v12) + Zustand + Tailwind CSS

### Setup
- Initialize with: npm create vite@latest . -- --template react-ts
- Install: @xyflow/react, zustand, tailwindcss @tailwindcss/vite

### Files to create

frontend/src/
├── api/
│   ├── client.ts              # Axios/fetch wrapper, base URL http://localhost:8000
│   ├── graphs.ts              # CRUD: listGraphs, getGraph, createGraph, updateGraph, deleteGraph
│   └── execution.ts           # executeGraph (POST), connectExecutionSSE (EventSource for /api/execute/{id}/stream — build the SSE listener even though the backend endpoint isn't SSE yet, Instance B is adding that)
├── stores/
│   ├── graphStore.ts          # Zustand: nodes, edges, addNode, removeNode, updateNodeConfig, onNodesChange, onEdgesChange, selectedNodeId
│   └── executionStore.ts      # Zustand: currentRunId, nodeStatuses (map of nodeId → pending/running/completed/failed), logs, isRunning, startExecution, onSSEEvent
├── components/
│   ├── Canvas/
│   │   ├── AgentCanvas.tsx    # React Flow wrapper — renders nodes/edges from graphStore, handles onConnect, onDrop, drag-over. Background grid, minimap, controls.
│   │   └── NodePalette.tsx    # Left sidebar — lists node types from a static NODE_TYPES array (mirror the registry). Each item is draggable (onDragStart sets type in dataTransfer).
│   ├── Nodes/
│   │   ├── LLMQueryNode.tsx   # Circle shape, shows label + model name, colored border based on execution status
│   │   ├── InputNode.tsx      # Rectangle, green accent, shows variable name
│   │   ├── OutputNode.tsx     # Rectangle, blue accent
│   │   ├── ToolNode.tsx       # Rectangle, orange accent
│   │   └── ConditionalNode.tsx # Diamond/rectangle, multiple output handles (true/false)
│   └── Panels/
│       ├── ConfigPanel.tsx    # Right sidebar — when a node is selected, show editable form for its config (model, system prompt, temperature, etc). Use selectedNodeId from graphStore.
│       ├── ExecutionPanel.tsx # Bottom panel — "Run" button, shows execution progress, node-by-node status from executionStore
│       └── LogViewer.tsx      # Expandable log viewer showing full I/O per node from execution results
├── pages/
│   ├── BuilderPage.tsx        # Main page: NodePalette (left) + AgentCanvas (center) + ConfigPanel (right) + ExecutionPanel (bottom)
│   └── DashboardPage.tsx      # Lists saved graphs with name, description, last modified. Click to open in builder. Create new button.
├── App.tsx                    # React Router: / → DashboardPage, /builder/:id → BuilderPage
├── main.tsx                   # Entry point
└── index.css                  # Tailwind imports

### Visual design rules
- LLM Query nodes: CIRCLES (use a custom node with rounded-full CSS)
- Input/Output/Tool/Conditional nodes: RECTANGLES
- Node border color reflects execution status: gray=idle, blue=running, green=completed, red=failed
- Dark background (#1a1a2e or similar), light text
- Node palette: left sidebar ~240px wide
- Config panel: right sidebar ~320px wide, only visible when a node is selected

### Key behaviors
1. Drag from palette → drop on canvas → creates node with unique ID and default config
2. Connect nodes by dragging from output handle to input handle
3. Selecting a node opens its config in the right panel
4. Save button calls updateGraph with current nodes/edges/positions serialized to GraphDefinition format
5. Run button calls executeGraph, then listens to SSE for real-time status updates
6. Dashboard page loads graph list on mount, supports create/delete

### Important
- The backend runs at http://localhost:8000 with CORS already configured for localhost:5173
- Match the Pydantic schemas exactly when sending/receiving data
- Node IDs should be generated client-side (use crypto.randomUUID())
- Store graph definition as {nodes, edges, variables} matching GraphDefinition schema
- Use @xyflow/react nodeTypes registration to map type strings to custom components