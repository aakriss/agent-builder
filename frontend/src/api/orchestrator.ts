import { api } from './client';

export interface OrchestratorRun {
  id: string;
  graph_id: string;
  graph_name: string;
  parent_run_id: string | null;
  status: string;
  input_data: Record<string, unknown>;
  output_data: Record<string, unknown> | null;
  started_at: string;
  completed_at: string | null;
  error: string | null;
  total_steps: number;
  completed_steps: number;
  children: OrchestratorRun[];
}

export const orchestratorApi = {
  getRuns: (status?: string, limit = 50) =>
    api.get<OrchestratorRun[]>(`/orchestrator/runs?limit=${limit}${status ? `&status=${status}` : ''}`),
  getTree: (runId: string) =>
    api.get<OrchestratorRun>(`/orchestrator/tree/${runId}`),
};

export function connectOrchestratorWS(
  onEvent: (event: Record<string, unknown>) => void,
): { close: () => void } {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws/orchestrator`;
  const ws = new WebSocket(wsUrl);

  ws.onmessage = (msg) => {
    try {
      const data = JSON.parse(msg.data);
      onEvent(data);
    } catch {
      // ignore
    }
  };

  ws.onerror = () => {};
  ws.onclose = () => {};

  return {
    close: () => ws.close(),
  };
}
