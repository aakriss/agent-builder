import { create } from 'zustand';
import {
  type Node,
  type Edge,
  type OnNodesChange,
  type OnEdgesChange,
  type OnConnect,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
} from '@xyflow/react';
import type { NodeConfig, ExecutionRun } from '../types/graph';

interface HistoryEntry {
  nodes: Node[];
  edges: Edge[];
}

interface GraphState {
  // Graph metadata
  graphId: string | null;
  graphName: string;

  // React Flow state
  nodes: Node[];
  edges: Edge[];
  selectedNodeId: string | null;

  // Execution
  executionResult: ExecutionRun | null;
  isExecuting: boolean;
  nodeStatuses: Record<string, 'pending' | 'running' | 'completed' | 'failed'>;
  nodeOutputs: Record<string, unknown>;

  // Undo/redo
  history: HistoryEntry[];
  historyIndex: number;

  // Actions
  onNodesChange: OnNodesChange;
  onEdgesChange: OnEdgesChange;
  onConnect: OnConnect;
  setSelectedNode: (id: string | null) => void;
  addNode: (type: string, position: { x: number; y: number }) => void;
  updateNodeConfig: (nodeId: string, config: NodeConfig) => void;
  updateNodeLabel: (nodeId: string, label: string) => void;
  deleteNode: (nodeId: string) => void;
  setGraph: (id: string, name: string, nodes: Node[], edges: Edge[]) => void;
  clearGraph: () => void;
  setExecutionResult: (result: ExecutionRun | null) => void;
  setIsExecuting: (v: boolean) => void;
  setNodeStatus: (nodeId: string, status: 'pending' | 'running' | 'completed' | 'failed') => void;
  clearNodeStatuses: () => void;
  setNodeOutput: (nodeId: string, output: unknown) => void;
  clearNodeOutputs: () => void;
  setNodes: (nodes: Node[]) => void;
  undo: () => void;
  redo: () => void;
}

const MAX_HISTORY = 50;

let nodeCounter = 0;

function pushHistory(state: GraphState): Partial<GraphState> {
  const entry: HistoryEntry = {
    nodes: JSON.parse(JSON.stringify(state.nodes)),
    edges: JSON.parse(JSON.stringify(state.edges)),
  };
  const newHistory = state.history.slice(0, state.historyIndex + 1);
  newHistory.push(entry);
  if (newHistory.length > MAX_HISTORY) newHistory.shift();
  return { history: newHistory, historyIndex: newHistory.length - 1 };
}

export const useGraphStore = create<GraphState>((set, get) => ({
  graphId: null,
  graphName: 'Untitled Agent',
  nodes: [],
  edges: [],
  selectedNodeId: null,
  executionResult: null,
  isExecuting: false,
  nodeStatuses: {},
  nodeOutputs: {},
  history: [{ nodes: [], edges: [] }],
  historyIndex: 0,

  onNodesChange: (changes) => {
    const state = get();
    const updated = applyNodeChanges(changes, state.nodes);

    // Track removals for undo
    const hasRemoval = changes.some((c) => c.type === 'remove');
    if (hasRemoval) {
      set((s) => ({ nodes: updated, ...pushHistory(s) }));
    } else {
      set({ nodes: updated });
    }
  },

  onEdgesChange: (changes) => {
    const state = get();
    const updated = applyEdgeChanges(changes, state.edges);

    const hasRemoval = changes.some((c) => c.type === 'remove');
    if (hasRemoval) {
      set((s) => ({ edges: updated, ...pushHistory(s) }));
    } else {
      set({ edges: updated });
    }
  },

  onConnect: (params) => {
    set((s) => ({
      edges: addEdge(params, s.edges),
      ...pushHistory(s),
    }));
  },

  setSelectedNode: (id) => set({ selectedNodeId: id }),

  addNode: (type, position) => {
    const id = `node-${++nodeCounter}-${Date.now()}`;
    const labels: Record<string, string> = {
      llm_query: 'LLM Query',
      input: 'Input',
      output: 'Output',
      tool_function: 'Tool',
      conditional: 'Conditional',
      loop: 'Loop',
      human_input: 'Human Input',
      subgraph: 'Subgraph',
      knowledge_retrieval: 'Knowledge Retrieval',
      note: 'Note',
      orchestrator: 'Orchestrator',
    };
    const defaults: Record<string, NodeConfig> = {
      llm_query: {
        model: 'claude-sonnet-4-20250514',
        system_prompt: '',
        user_prompt_template: '{{ input }}',
        temperature: 1.0,
        max_tokens: 4096,
      },
      input: { variable_name: 'input', description: '' },
      output: {},
      tool_function: { code: '', timeout_seconds: 30 },
      conditional: { condition_type: 'contains', condition_value: '' },
      loop: { loop_type: 'for_each', max_iterations: 10 },
      human_input: { prompt_message: 'Please provide input:' },
      subgraph: { subgraph_id: '' },
      knowledge_retrieval: { query_template: '', top_k: 5, collection_name: 'default', provider: 'chromadb' },
      note: { text: '' },
      orchestrator: {
        task_prompt_template: '',
        decomposition_model: 'claude-sonnet-4-20250514',
        synthesis_model: 'claude-sonnet-4-20250514',
        max_parallel_tasks: 5,
        available_subgraph_ids: [],
        synthesis_prompt: 'Synthesize the following results into a coherent response:',
        max_tokens: 4096,
      },
    };
    const newNode: Node = {
      id,
      type,
      position,
      data: {
        label: labels[type] || type,
        config: defaults[type] || {},
      },
    };

    set((s) => ({
      nodes: [...s.nodes, newNode],
      selectedNodeId: id,
      ...pushHistory(s),
    }));
  },

  updateNodeConfig: (nodeId, config) => {
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === nodeId
          ? { ...n, data: { ...(n.data as Record<string, unknown>), config } }
          : n
      ),
    }));
  },

  updateNodeLabel: (nodeId, label) => {
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === nodeId
          ? { ...n, data: { ...(n.data as Record<string, unknown>), label } }
          : n
      ),
    }));
  },

  deleteNode: (nodeId) => {
    set((s) => ({
      nodes: s.nodes.filter((n) => n.id !== nodeId),
      edges: s.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
      selectedNodeId: s.selectedNodeId === nodeId ? null : s.selectedNodeId,
      ...pushHistory(s),
    }));
  },

  setGraph: (id, name, nodes, edges) => {
    set({
      graphId: id,
      graphName: name,
      nodes,
      edges,
      selectedNodeId: null,
      history: [{ nodes: JSON.parse(JSON.stringify(nodes)), edges: JSON.parse(JSON.stringify(edges)) }],
      historyIndex: 0,
    });
  },

  clearGraph: () => {
    set({
      graphId: null,
      graphName: 'Untitled Agent',
      nodes: [],
      edges: [],
      selectedNodeId: null,
      executionResult: null,
      isExecuting: false,
      nodeStatuses: {},
      nodeOutputs: {},
      history: [{ nodes: [], edges: [] }],
      historyIndex: 0,
    });
  },

  setExecutionResult: (result) => set({ executionResult: result }),
  setIsExecuting: (v) => set({ isExecuting: v }),
  setNodeStatus: (nodeId, status) =>
    set((s) => ({ nodeStatuses: { ...s.nodeStatuses, [nodeId]: status } })),
  clearNodeStatuses: () => set({ nodeStatuses: {} }),
  setNodeOutput: (nodeId, output) =>
    set((s) => ({ nodeOutputs: { ...s.nodeOutputs, [nodeId]: output } })),
  clearNodeOutputs: () => set({ nodeOutputs: {} }),
  setNodes: (nodes) => set({ nodes }),

  undo: () => {
    const { historyIndex, history } = get();
    if (historyIndex > 0) {
      const prev = history[historyIndex - 1];
      set({
        nodes: JSON.parse(JSON.stringify(prev.nodes)),
        edges: JSON.parse(JSON.stringify(prev.edges)),
        historyIndex: historyIndex - 1,
      });
    }
  },

  redo: () => {
    const { historyIndex, history } = get();
    if (historyIndex < history.length - 1) {
      const next = history[historyIndex + 1];
      set({
        nodes: JSON.parse(JSON.stringify(next.nodes)),
        edges: JSON.parse(JSON.stringify(next.edges)),
        historyIndex: historyIndex + 1,
      });
    }
  },
}));
