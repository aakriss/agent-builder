import { create } from 'zustand';
import type { ExecutionRun } from '../types/graph';

type NodeStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

interface ExecutionLog {
  nodeId: string;
  type: string;
  timestamp: string;
  data?: unknown;
}

interface NodeOutputInfo {
  nodeId: string;
  nodeType: string;
  status: NodeStatus;
  output: unknown;
  tokenUsage?: { input_tokens: number; output_tokens: number };
  timestamp: string;
  durationMs?: number;
}

interface ExecutionState {
  currentRunId: string | null;
  nodeStatuses: Record<string, NodeStatus>;
  nodeOutputs: Record<string, NodeOutputInfo>;
  logs: ExecutionLog[];
  isRunning: boolean;
  executionResult: ExecutionRun | null;
  selectedNodeOutput: NodeOutputInfo | null;

  startExecution: (runId: string, nodeIds: string[]) => void;
  onSSEEvent: (event: { type: string; node_id?: string; status?: string; data?: unknown }) => void;
  setResult: (result: ExecutionRun | null) => void;
  setIsRunning: (v: boolean) => void;
  selectNodeOutput: (nodeId: string | null) => void;
  reset: () => void;
}

export const useExecutionStore = create<ExecutionState>((set, get) => ({
  currentRunId: null,
  nodeStatuses: {},
  nodeOutputs: {},
  logs: [],
  isRunning: false,
  executionResult: null,
  selectedNodeOutput: null,

  startExecution: (runId, nodeIds) => {
    const statuses: Record<string, NodeStatus> = {};
    nodeIds.forEach((id) => { statuses[id] = 'pending'; });
    set({
      currentRunId: runId,
      nodeStatuses: statuses,
      nodeOutputs: {},
      logs: [],
      isRunning: true,
      executionResult: null,
      selectedNodeOutput: null,
    });
  },

  onSSEEvent: (event) => {
    const { nodeStatuses, nodeOutputs, logs } = get();
    const log: ExecutionLog = {
      nodeId: event.node_id || '',
      type: event.type,
      timestamp: new Date().toISOString(),
      data: event.data,
    };

    const updated = { ...nodeStatuses };
    const updatedOutputs = { ...nodeOutputs };

    if (event.type === 'node_status' && event.node_id && event.status) {
      const statusMap: Record<string, NodeStatus> = {
        running: 'running',
        completed: 'completed',
        failed: 'failed',
        skipped: 'skipped',
      };
      const status = statusMap[event.status] || 'running';
      updated[event.node_id] = status;

      // Track node output data
      const data = event.data as Record<string, unknown> | undefined;
      if (data && (status === 'completed' || status === 'failed')) {
        updatedOutputs[event.node_id] = {
          nodeId: event.node_id,
          nodeType: (data.node_type as string) || '',
          status,
          output: data.output_preview || data.output || '',
          tokenUsage: data.token_usage as NodeOutputInfo['tokenUsage'],
          timestamp: new Date().toISOString(),
          durationMs: data.duration_ms as number | undefined,
        };
      }
    }

    set({ nodeStatuses: updated, nodeOutputs: updatedOutputs, logs: [...logs, log] });

    if (event.type === 'execution_complete') {
      set({ isRunning: false });
    }
  },

  selectNodeOutput: (nodeId) => {
    if (!nodeId) {
      set({ selectedNodeOutput: null });
      return;
    }
    const info = get().nodeOutputs[nodeId] || null;
    set({ selectedNodeOutput: info });
  },

  setResult: (result) => set({ executionResult: result }),
  setIsRunning: (v) => set({ isRunning: v }),
  reset: () => set({
    currentRunId: null,
    nodeStatuses: {},
    nodeOutputs: {},
    logs: [],
    isRunning: false,
    executionResult: null,
    selectedNodeOutput: null,
  }),
}));
