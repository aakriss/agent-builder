import { create } from 'zustand';
import { orchestratorApi, type OrchestratorRun } from '../api/orchestrator';

interface OrchestratorState {
  runs: OrchestratorRun[];
  loading: boolean;
  selectedTreeRunId: string | null;
  treeData: OrchestratorRun | null;
  filter: string | null;

  fetchRuns: (status?: string) => Promise<void>;
  fetchTree: (runId: string) => Promise<void>;
  setFilter: (status: string | null) => void;
  setSelectedTreeRunId: (runId: string | null) => void;
  updateFromWS: (event: Record<string, unknown>) => void;
}

export const useOrchestratorStore = create<OrchestratorState>((set, get) => ({
  runs: [],
  loading: false,
  selectedTreeRunId: null,
  treeData: null,
  filter: null,

  fetchRuns: async (status) => {
    set({ loading: true });
    try {
      const runs = await orchestratorApi.getRuns(status || undefined);
      set({ runs, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  fetchTree: async (runId) => {
    try {
      const tree = await orchestratorApi.getTree(runId);
      set({ treeData: tree, selectedTreeRunId: runId });
    } catch {
      // ignore
    }
  },

  setFilter: (status) => {
    set({ filter: status });
    get().fetchRuns(status || undefined);
  },

  setSelectedTreeRunId: (runId) => {
    if (runId) {
      get().fetchTree(runId);
    } else {
      set({ selectedTreeRunId: null, treeData: null });
    }
  },

  updateFromWS: (event) => {
    const { runs } = get();
    const runId = event.run_id as string;
    const status = (event.data as Record<string, unknown>)?.status as string;
    const eventType = event.event as string;

    if (eventType === 'execution_complete' && runId) {
      // Update run status in list
      const updated = runs.map((r) => {
        if (r.id === runId) return { ...r, status: status || r.status };
        // Check children recursively
        return updateRunInTree(r, runId, status);
      });
      set({ runs: updated });

      // Refresh the tree if viewing this run
      const { selectedTreeRunId } = get();
      if (selectedTreeRunId) {
        get().fetchTree(selectedTreeRunId);
      }
    }

    // For node_status events, refresh if we're viewing the tree
    if (eventType === 'node_status') {
      const { selectedTreeRunId } = get();
      if (selectedTreeRunId) {
        // Debounce: only refresh tree on completion events
      }
    }
  },
}));

function updateRunInTree(run: OrchestratorRun, targetId: string, status: string): OrchestratorRun {
  if (run.id === targetId) return { ...run, status };
  if (run.children.length === 0) return run;
  return {
    ...run,
    children: run.children.map((c) => updateRunInTree(c, targetId, status)),
  };
}
