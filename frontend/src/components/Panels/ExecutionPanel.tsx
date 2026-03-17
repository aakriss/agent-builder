import { useState, useRef } from 'react';
import { useGraphStore } from '../../stores/graphStore';
import { useExecutionStore } from '../../stores/executionStore';
import { executionApi, connectExecutionWS, connectExecutionSSE } from '../../api/execution';
import { LogViewer } from './LogViewer';
import { ExecutionHistoryPanel } from './ExecutionHistoryPanel';

export function ExecutionPanel() {
  const { graphId, nodes, setNodeStatus, clearNodeStatuses } = useGraphStore();
  const { isRunning, executionResult, startExecution, onSSEEvent, setResult, setIsRunning } =
    useExecutionStore();
  const [inputText, setInputText] = useState('');
  const [humanInputPrompt, setHumanInputPrompt] = useState<string | null>(null);
  const [humanInputValue, setHumanInputValue] = useState('');
  const wsRef = useRef<{ close: () => void; sendInput: (s: string) => void } | null>(null);

  const handleExecute = async () => {
    if (!graphId || isRunning) return;
    clearNodeStatuses();

    const nodeIds = nodes.map((n) => n.id);
    nodeIds.forEach((id) => setNodeStatus(id, 'pending'));

    try {
      // First do sync execute to create run record
      const result = await executionApi.execute(graphId, { input: inputText });
      startExecution(result.id, nodeIds);

      // Try WebSocket first
      const wsConn = connectExecutionWS(
        graphId,
        { input: inputText },
        (event) => {
          onSSEEvent(event);
          if (event.node_id && event.status === 'running') setNodeStatus(event.node_id, 'running');
          if (event.node_id && event.status === 'completed') setNodeStatus(event.node_id, 'completed');
          if (event.node_id && event.status === 'failed') setNodeStatus(event.node_id, 'failed');
          if (event.type === 'execution_complete') {
            setResult(result);
            setIsRunning(false);
            wsRef.current = null;
          }
        },
        () => {
          // WebSocket failed, fallback to SSE
          wsConn.close();
          const cleanup = connectExecutionSSE(
            graphId,
            result.id,
            (event) => {
              onSSEEvent(event);
              if (event.node_id && event.type === 'node_status') {
                if (event.status === 'running') setNodeStatus(event.node_id, 'running');
                if (event.status === 'completed') setNodeStatus(event.node_id, 'completed');
                if (event.status === 'failed') setNodeStatus(event.node_id, 'failed');
              }
              if (event.type === 'execution_complete') {
                setResult(result);
                setIsRunning(false);
              }
            },
            () => {
              cleanup();
              setResult(result);
              setIsRunning(false);
              if (result.status === 'completed') {
                nodeIds.forEach((id) => setNodeStatus(id, 'completed'));
              } else if (result.status === 'failed') {
                nodeIds.forEach((id) => setNodeStatus(id, 'failed'));
              }
            }
          );
        },
        (nodeId, prompt) => {
          // Human input requested
          setHumanInputPrompt(`[${nodeId}] ${prompt}`);
        }
      );
      wsRef.current = wsConn;
    } catch (err) {
      setResult({
        id: '',
        graph_id: graphId,
        status: 'failed',
        input_data: {},
        output_data: null,
        started_at: new Date().toISOString(),
        completed_at: null,
        error: err instanceof Error ? err.message : 'Unknown error',
      });
      setIsRunning(false);
    }
  };

  const handleSubmitHumanInput = () => {
    if (wsRef.current) {
      wsRef.current.sendInput(humanInputValue);
    }
    setHumanInputPrompt(null);
    setHumanInputValue('');
  };

  return (
    <div className="bg-slate-800 border-t border-slate-700 max-h-72 overflow-y-auto">
      <div className="flex gap-2 p-4 pb-3">
        <input
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Enter input text..."
          className="flex-1 bg-slate-700 border border-slate-600 rounded px-3 py-1.5 text-sm text-white"
          onKeyDown={(e) => e.key === 'Enter' && handleExecute()}
        />
        <button
          onClick={handleExecute}
          disabled={!graphId || isRunning}
          className="px-4 py-1.5 rounded bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
        >
          {isRunning ? 'Running...' : 'Run'}
        </button>
      </div>

      {/* Human Input Dialog */}
      {humanInputPrompt && (
        <div className="mx-4 mb-3 p-3 bg-pink-500/10 border border-pink-500/30 rounded">
          <div className="text-xs text-pink-400 mb-2">{humanInputPrompt}</div>
          <div className="flex gap-2">
            <input
              value={humanInputValue}
              onChange={(e) => setHumanInputValue(e.target.value)}
              placeholder="Your response..."
              className="flex-1 bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
              onKeyDown={(e) => e.key === 'Enter' && handleSubmitHumanInput()}
            />
            <button
              onClick={handleSubmitHumanInput}
              className="px-3 py-1 rounded bg-pink-600 hover:bg-pink-500 text-xs font-medium"
            >
              Submit
            </button>
          </div>
        </div>
      )}

      {executionResult && (
        <div className="text-sm px-4 pb-3">
          <div className="flex items-center gap-2 mb-2">
            <span
              className={`w-2 h-2 rounded-full ${
                executionResult.status === 'completed'
                  ? 'bg-green-400'
                  : executionResult.status === 'running'
                  ? 'bg-blue-400 animate-pulse'
                  : 'bg-red-400'
              }`}
            />
            <span className="text-slate-400">
              Status: <span className="text-white">{executionResult.status}</span>
            </span>
          </div>
          {executionResult.error && (
            <pre className="text-red-400 bg-slate-900 rounded p-2 text-xs overflow-auto">
              {executionResult.error}
            </pre>
          )}
          {executionResult.output_data && (
            <pre className="text-green-300 bg-slate-900 rounded p-2 text-xs overflow-auto max-h-36">
              {JSON.stringify(executionResult.output_data, null, 2)}
            </pre>
          )}
        </div>
      )}

      <LogViewer />
      <ExecutionHistoryPanel />
    </div>
  );
}
