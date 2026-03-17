import { api } from './client';
import type { ExecutionRun } from '../types/graph';

export const executionApi = {
  execute: (graphId: string, inputData: Record<string, unknown> = {}) =>
    api.post<ExecutionRun>(`/execute/${graphId}`, { input_data: inputData }),
};

export type ExecutionEvent = {
  type: string;
  node_id?: string;
  status?: string;
  data?: unknown;
  [key: string]: unknown;
};

/**
 * Connect via WebSocket for bidirectional execution streaming.
 * Falls back to SSE if WebSocket fails.
 */
export function connectExecutionWS(
  graphId: string,
  inputData: Record<string, unknown>,
  onEvent: (event: ExecutionEvent) => void,
  onError?: (err: Event | Error) => void,
  onWaitingForInput?: (nodeId: string, prompt: string) => void,
): { close: () => void; sendInput: (input: string) => void } {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws/execute/${graphId}`;
  const ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    ws.send(JSON.stringify({ input_data: inputData }));
  };

  ws.onmessage = (msg) => {
    try {
      const data = JSON.parse(msg.data);
      if (data.type === 'waiting_for_input' && onWaitingForInput) {
        onWaitingForInput(data.node_id, data.prompt_message);
        return;
      }
      // Normalize to SSE-like event shape
      onEvent({
        type: data.type || 'node_status',
        node_id: data.node_id,
        status: data.status,
        data,
      });
    } catch {
      // ignore parse errors
    }
  };

  ws.onerror = (err) => {
    onError?.(err);
  };

  ws.onclose = () => {
    // noop
  };

  return {
    close: () => ws.close(),
    sendInput: (input: string) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ user_input: input }));
      }
    },
  };
}

/**
 * SSE fallback for execution streaming.
 */
export function connectExecutionSSE(
  graphId: string,
  _runId: string,
  onEvent: (event: ExecutionEvent) => void,
  onError?: (err: Event) => void
): () => void {
  const url = `/api/execute/${graphId}/stream`;
  const controller = new AbortController();

  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
    body: JSON.stringify({ input_data: {} }),
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok || !response.body) {
        onError?.(new Event('fetch-error'));
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        let currentEvent = '';
        for (const line of lines) {
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            const dataStr = line.slice(5).trim();
            try {
              const data = JSON.parse(dataStr);
              const eventType = currentEvent || 'node_status';
              onEvent({ type: eventType, ...data });

              if (eventType === 'execution_complete') {
                return;
              }
            } catch {
              // ignore parse errors
            }
          } else if (line.trim() === '') {
            currentEvent = '';
          }
        }
      }
    })
    .catch((err) => {
      if (err.name !== 'AbortError') {
        onError?.(err);
      }
    });

  return () => controller.abort();
}
