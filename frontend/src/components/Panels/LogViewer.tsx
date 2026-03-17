import { useState } from 'react';
import { useExecutionStore } from '../../stores/executionStore';

export function LogViewer() {
  const { logs, executionResult } = useExecutionStore();
  const [expanded, setExpanded] = useState(false);

  if (logs.length === 0 && !executionResult) return null;

  return (
    <div className="border-t border-slate-700">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-2 text-xs text-slate-400 hover:text-slate-300 hover:bg-slate-700/50"
      >
        <span>Execution Logs ({logs.length} events)</span>
        <span>{expanded ? '▼' : '▶'}</span>
      </button>

      {expanded && (
        <div className="max-h-48 overflow-y-auto px-4 pb-3 space-y-1">
          {logs.map((log, i) => (
            <div key={i} className="text-xs font-mono flex gap-2">
              <span className="text-slate-500 shrink-0">
                {new Date(log.timestamp).toLocaleTimeString()}
              </span>
              <span
                className={
                  log.type === 'node_error'
                    ? 'text-red-400'
                    : log.type === 'node_complete'
                    ? 'text-green-400'
                    : log.type === 'node_start'
                    ? 'text-blue-400'
                    : 'text-slate-300'
                }
              >
                [{log.type}] {log.nodeId}
              </span>
              {log.data && (
                <span className="text-slate-500 truncate">
                  {typeof log.data === 'string' ? log.data : JSON.stringify(log.data)}
                </span>
              )}
            </div>
          ))}

          {executionResult?.output_data && (
            <div className="mt-2 pt-2 border-t border-slate-700">
              <div className="text-xs text-slate-400 mb-1">Output:</div>
              <pre className="text-xs text-green-300 bg-slate-900 rounded p-2 overflow-auto max-h-24">
                {JSON.stringify(executionResult.output_data, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}