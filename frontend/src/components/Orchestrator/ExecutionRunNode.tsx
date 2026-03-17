import { Handle, Position, type NodeProps } from '@xyflow/react';

interface RunNodeData {
  label: string;
  graphName: string;
  status: string;
  totalSteps: number;
  completedSteps: number;
  startedAt: string;
  completedAt: string | null;
  hasChildren: boolean;
  [key: string]: unknown;
}

const STATUS_COLORS: Record<string, { bg: string; border: string; text: string; dot: string }> = {
  running: { bg: 'bg-yellow-900/30', border: 'border-yellow-500', text: 'text-yellow-400', dot: 'bg-yellow-400' },
  completed: { bg: 'bg-green-900/30', border: 'border-green-500', text: 'text-green-400', dot: 'bg-green-400' },
  failed: { bg: 'bg-red-900/30', border: 'border-red-500', text: 'text-red-400', dot: 'bg-red-400' },
  pending: { bg: 'bg-slate-800', border: 'border-slate-600', text: 'text-slate-400', dot: 'bg-slate-400' },
};

export function ExecutionRunNode({ data }: NodeProps) {
  const d = data as RunNodeData;
  const colors = STATUS_COLORS[d.status] || STATUS_COLORS.pending;
  const progress = d.totalSteps > 0 ? Math.round((d.completedSteps / d.totalSteps) * 100) : 0;

  const duration = (() => {
    if (!d.startedAt) return '';
    const start = new Date(d.startedAt).getTime();
    const end = d.completedAt ? new Date(d.completedAt).getTime() : Date.now();
    const ms = end - start;
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  })();

  return (
    <div className={`rounded-xl border-2 ${colors.border} ${colors.bg} p-3 min-w-[200px] max-w-[260px] shadow-lg`}>
      <Handle type="target" position={Position.Top} className="!bg-slate-400 !w-2.5 !h-2.5 !border-0" />

      <div className="flex items-center gap-2 mb-2">
        <div className={`w-2.5 h-2.5 rounded-full ${colors.dot} ${d.status === 'running' ? 'animate-pulse' : ''}`} />
        <span className="text-sm font-semibold text-white truncate">{d.graphName}</span>
      </div>

      <div className="flex items-center justify-between text-xs mb-2">
        <span className={colors.text}>{d.status}</span>
        {duration && <span className="text-slate-500">{duration}</span>}
      </div>

      {d.totalSteps > 0 && (
        <div className="mb-1">
          <div className="flex items-center justify-between text-[10px] text-slate-500 mb-0.5">
            <span>{d.completedSteps}/{d.totalSteps} steps</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                d.status === 'failed' ? 'bg-red-500' : d.status === 'completed' ? 'bg-green-500' : 'bg-yellow-500'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {d.hasChildren && (
        <Handle type="source" position={Position.Bottom} className="!bg-slate-400 !w-2.5 !h-2.5 !border-0" />
      )}
    </div>
  );
}
