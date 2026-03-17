import { useState, useEffect } from 'react';
import { useGraphStore } from '../../stores/graphStore';
import { graphsApi } from '../../api/graphs';
import type { ExecutionRun } from '../../types/graph';

export function ExecutionHistoryPanel() {
  const { graphId } = useGraphStore();
  const [runs, setRuns] = useState<ExecutionRun[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [selectedRun, setSelectedRun] = useState<ExecutionRun | null>(null);

  useEffect(() => {
    if (graphId && expanded) {
      graphsApi.getExecutionHistory(graphId).then(setRuns).catch(() => setRuns([]));
    }
  }, [graphId, expanded]);

  if (!graphId) return null;

  const formatDuration = (run: ExecutionRun) => {
    if (!run.started_at || !run.completed_at) return '—';
    const ms = new Date(run.completed_at).getTime() - new Date(run.started_at).getTime();
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  return (
    <div className="border-t border-slate-700">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-2 text-xs text-slate-400 hover:text-slate-300 hover:bg-slate-700/50"
      >
        <span>Execution History</span>
        <span>{expanded ? '▼' : '▶'}</span>
      </button>

      {expanded && (
        <div className="max-h-48 overflow-y-auto px-4 pb-3">
          {runs.length === 0 ? (
            <div className="text-xs text-slate-500 py-2">No execution history</div>
          ) : (
            <div className="space-y-1">
              {runs.map((run) => (
                <button
                  key={run.id}
                  onClick={() => setSelectedRun(selectedRun?.id === run.id ? null : run)}
                  className={`w-full text-left px-2 py-1.5 rounded text-xs flex items-center gap-2 ${
                    selectedRun?.id === run.id ? 'bg-slate-600' : 'hover:bg-slate-700'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      run.status === 'completed'
                        ? 'bg-green-400'
                        : run.status === 'failed'
                        ? 'bg-red-400'
                        : 'bg-blue-400'
                    }`}
                  />
                  <span className="text-slate-300 truncate">
                    {new Date(run.started_at).toLocaleString()}
                  </span>
                  <span className="text-slate-500 shrink-0">{formatDuration(run)}</span>
                </button>
              ))}
            </div>
          )}

          {selectedRun && (
            <div className="mt-2 pt-2 border-t border-slate-700">
              <div className="text-xs text-slate-400 mb-1">
                Run {selectedRun.id.slice(0, 8)} — {selectedRun.status}
              </div>
              {selectedRun.error && (
                <pre className="text-red-400 bg-slate-900 rounded p-2 text-[10px] overflow-auto mb-1">
                  {selectedRun.error}
                </pre>
              )}
              {selectedRun.output_data && (
                <pre className="text-green-300 bg-slate-900 rounded p-2 text-[10px] overflow-auto max-h-20">
                  {JSON.stringify(selectedRun.output_data, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
