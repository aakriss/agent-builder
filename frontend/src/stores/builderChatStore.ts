import { create } from 'zustand';
import type { Node, Edge } from '@xyflow/react';
import { builderApi, type BuilderMessage, type GraphOperation } from '../api/builder';
import { useGraphStore } from './graphStore';
import type { GraphDefinition, NodeConfig } from '../types/graph';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  operations?: GraphOperation[];
  status?: 'pending' | 'approved' | 'rejected' | 'applied';
  timestamp: number;
}

interface BuilderChatState {
  messages: ChatMessage[];
  isLoading: boolean;
  error: string | null;

  sendMessage: (content: string) => Promise<void>;
  approveOperations: (messageId: string) => void;
  rejectOperations: (messageId: string) => void;
  clearChat: () => void;
}

function getGraphState(): GraphDefinition | null {
  const { nodes, edges } = useGraphStore.getState();
  if (nodes.length === 0) return null;
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.type || 'llm_query',
      label: (n.data as { label: string }).label || '',
      position_x: n.position.x,
      position_y: n.position.y,
      config: (n.data as { config: Record<string, unknown> }).config || {},
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      source_handle: e.sourceHandle || 'output',
      target: e.target,
      target_handle: e.targetHandle || 'input',
    })),
    variables: {},
  };
}

function toApiMessages(messages: ChatMessage[]): BuilderMessage[] {
  // Keep last 20 messages, only user/assistant content
  const recent = messages.slice(-20);
  return recent.map((m) => ({
    role: m.role,
    content: m.content,
  }));
}

const DEFAULT_CONFIGS: Record<string, NodeConfig> = {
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
};

function applyOperations(operations: GraphOperation[]) {
  const store = useGraphStore.getState();

  // Push a history snapshot BEFORE applying (for atomic undo)
  const snapshotNodes = JSON.parse(JSON.stringify(store.nodes));
  const snapshotEdges = JSON.parse(JSON.stringify(store.edges));

  let currentNodes = [...store.nodes];
  let currentEdges = [...store.edges];

  for (const op of operations) {
    switch (op.tool) {
      case 'add_node': {
        const { type, label, config, position_x, position_y, _generated_id } = op.params;
        const nodeType = type as string;
        const mergedConfig = {
          ...(DEFAULT_CONFIGS[nodeType] || {}),
          ...(config as Record<string, unknown> || {}),
        };
        const newNode: Node = {
          id: _generated_id as string,
          type: nodeType,
          position: { x: position_x as number, y: position_y as number },
          data: {
            label: label as string,
            config: mergedConfig,
          },
        };
        currentNodes = [...currentNodes, newNode];
        break;
      }
      case 'delete_node': {
        const nodeId = op.params.node_id as string;
        currentNodes = currentNodes.filter((n) => n.id !== nodeId);
        currentEdges = currentEdges.filter(
          (e) => e.source !== nodeId && e.target !== nodeId
        );
        break;
      }
      case 'connect_nodes': {
        const edge: Edge = {
          id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          source: op.params.source_id as string,
          target: op.params.target_id as string,
          sourceHandle: (op.params.source_handle as string) || 'output',
          targetHandle: (op.params.target_handle as string) || 'input',
        };
        currentEdges = [...currentEdges, edge];
        break;
      }
      case 'update_node_config': {
        const nodeId = op.params.node_id as string;
        const updates = op.params.config_updates as Record<string, unknown>;
        currentNodes = currentNodes.map((n) => {
          if (n.id !== nodeId) return n;
          const existing = (n.data as { config: Record<string, unknown> }).config || {};
          return {
            ...n,
            data: {
              ...n.data,
              config: { ...existing, ...updates },
            },
          };
        });
        break;
      }
      case 'update_node_label': {
        const nodeId = op.params.node_id as string;
        const label = op.params.label as string;
        currentNodes = currentNodes.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, label } } : n
        );
        break;
      }
      case 'remove_edge': {
        const srcId = op.params.source_id as string;
        const tgtId = op.params.target_id as string;
        currentEdges = currentEdges.filter(
          (e) => !(e.source === srcId && e.target === tgtId)
        );
        break;
      }
    }
  }

  // Apply all at once + push history for atomic undo
  useGraphStore.setState({
    nodes: currentNodes,
    edges: currentEdges,
    history: [
      ...store.history.slice(0, store.historyIndex + 1),
      { nodes: snapshotNodes, edges: snapshotEdges },
      { nodes: JSON.parse(JSON.stringify(currentNodes)), edges: JSON.parse(JSON.stringify(currentEdges)) },
    ],
    historyIndex: store.historyIndex + 2,
  });
}

export const useBuilderChatStore = create<BuilderChatState>((set, get) => ({
  messages: [],
  isLoading: false,
  error: null,

  sendMessage: async (content: string) => {
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content,
      timestamp: Date.now(),
    };

    set((s) => ({
      messages: [...s.messages, userMsg],
      isLoading: true,
      error: null,
    }));

    try {
      const allMessages = [...get().messages];
      const apiMessages = toApiMessages(allMessages);
      const graphState = getGraphState();

      const response = await builderApi.chat(apiMessages, graphState);

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-resp`,
        role: 'assistant',
        content: response.text || '',
        operations: response.operations || undefined,
        status: response.operations ? 'pending' : undefined,
        timestamp: Date.now(),
      };

      set((s) => ({
        messages: [...s.messages, assistantMsg],
        isLoading: false,
      }));
    } catch (err) {
      const errorText = err instanceof Error ? err.message : 'Unknown error';
      set({ isLoading: false, error: errorText });
      // Add error as assistant message
      const errorMsg: ChatMessage = {
        id: `msg-${Date.now()}-err`,
        role: 'assistant',
        content: `Error: ${errorText}`,
        timestamp: Date.now(),
      };
      set((s) => ({ messages: [...s.messages, errorMsg] }));
    }
  },

  approveOperations: (messageId: string) => {
    const { messages } = get();
    const msg = messages.find((m) => m.id === messageId);
    if (!msg?.operations) return;

    applyOperations(msg.operations);

    // Update message status and add approval message to history
    set({
      messages: [
        ...messages.map((m) =>
          m.id === messageId ? { ...m, status: 'applied' as const } : m
        ),
        {
          id: `msg-${Date.now()}-approve`,
          role: 'user' as const,
          content: 'Approved and applied the changes.',
          timestamp: Date.now(),
        },
      ],
    });
  },

  rejectOperations: (messageId: string) => {
    const { messages } = get();

    set({
      messages: [
        ...messages.map((m) =>
          m.id === messageId ? { ...m, status: 'rejected' as const } : m
        ),
        {
          id: `msg-${Date.now()}-reject`,
          role: 'user' as const,
          content: 'Rejected. Please revise the plan.',
          timestamp: Date.now(),
        },
      ],
    });
  },

  clearChat: () => set({ messages: [], isLoading: false, error: null }),
}));
