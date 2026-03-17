import { useExecutionStore } from '../../stores/executionStore';
import { useGraphStore } from '../../stores/graphStore';

export function NodeOutputPanel() {
  const { selectedNodeId } = useGraphStore();
  const { nodeOutputs, nodeStatuses, selectedNodeOutput, selectNodeOutput } = useExecutionStore();

  // Auto-select when a node is clicked
  const nodeId = selectedNodeId;
  const info = nodeId ? nodeOutputs[nodeId] : null;
  const status = nodeId ? nodeStatuses[nodeId] : null;
  const display = selectedNodeOutput || info;

  if (!nodeId || (!display && !status)) return null;

  return (
    <div className="absolute bottom-0 right-0 w-96 max-h-72 bg-slate-800 border-l border-t border-slate-700 z-20 flex flex-col shadow-xl">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-300 uppercase">Node Output</span>
          {status && (
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                status === 'completed'
                  ? 'bg-green-500/20 text-green-400'
                  : status === 'running'
                  ? 'bg-blue-500/20 text-blue-400'
                  : status === 'failed'
                  ? 'bg-red-500/20 text-red-400'
                  : status === 'skipped'
                  ? 'bg-yellow-500/20 text-yellow-400'
                  : 'bg-slate-500/20 text-slate-400'
              }`}
            >
              {status}
            </span>
          )}
        </div>
        <button
          onClick={() => selectNodeOutput(null)}
          className="text-slate-400 hover:text-white text-xs"
        >
          X
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 text-xs">
        <div className="text-slate-400 mb-1">
          <span className="text-slate-500">ID:</span> {nodeId}
        </div>
        {display?.nodeType && (
          <div className="text-slate-400 mb-1">
            <span className="text-slate-500">Type:</span> {display.nodeType}
          </div>
        )}
        {display?.durationMs !== undefined && (
          <div className="text-slate-400 mb-1">
            <span className="text-slate-500">Duration:</span> {display.durationMs}ms
          </div>
        )}
        {display?.tokenUsage && (
          <div className="text-slate-400 mb-2">
            <span className="text-slate-500">Tokens:</span>{' '}
            {display.tokenUsage.input_tokens} in / {display.tokenUsage.output_tokens} out
          </div>
        )}
        {display?.timestamp && (
          <div className="text-slate-400 mb-2">
            <span className="text-slate-500">Time:</span>{' '}
            {new Date(display.timestamp).toLocaleTimeString()}
          </div>
        )}

        {display?.output ? (
          <pre className="bg-slate-900 rounded p-2 text-green-300 whitespace-pre-wrap break-words overflow-auto max-h-36">
            {typeof display.output === 'string'
              ? display.output
              : JSON.stringify(display.output, null, 2)}
          </pre>
        ) : status === 'running' ? (
          <div className="text-blue-400 animate-pulse">Running...</div>
        ) : status === 'pending' ? (
          <div className="text-slate-500">Pending...</div>
        ) : (
          <div className="text-slate-500">No output available</div>
        )}
      </div>
    </div>
  );
}
