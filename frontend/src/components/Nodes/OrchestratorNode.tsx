import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useGraphStore } from '../../stores/graphStore';

export function OrchestratorNode({ id, data, selected }: NodeProps) {
  const status = useGraphStore((s) => s.nodeStatuses[id]);
  const label = (data as Record<string, string>).label;

  let statusClass = 'border-rose-400/60';
  if (status === 'running') statusClass = 'border-yellow-400 shadow-lg shadow-yellow-400/20 animate-pulse';
  else if (status === 'completed') statusClass = 'border-green-400 shadow-lg shadow-green-400/10';
  else if (status === 'failed') statusClass = 'border-red-400 shadow-lg shadow-red-400/10';

  return (
    <div
      className={`
        flex flex-col items-center justify-center
        w-44 h-24 rounded-xl
        bg-rose-600/80 border-2 ${statusClass}
        text-white text-sm font-medium
        cursor-pointer select-none
        hover:border-rose-300 hover:bg-rose-600/90
        transition-all duration-150
        ${selected ? 'ring-2 ring-rose-300' : ''}
      `}
      title={label}
    >
      <Handle type="target" position={Position.Left} id="input" className="!bg-rose-300 !w-3 !h-3 !border-2 !border-rose-500" />
      <div className="flex items-center gap-1.5">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-rose-200/70 shrink-0">
          <circle cx="12" cy="5" r="3" />
          <circle cx="5" cy="19" r="3" />
          <circle cx="19" cy="19" r="3" />
          <path d="M12 8v3M9.5 14l-3 3M14.5 14l3 3" strokeLinecap="round" />
        </svg>
        <span className="truncate max-w-[90px]">{label}</span>
      </div>
      <span className="text-[10px] text-rose-300/60 mt-0.5">Orchestrator</span>
      <Handle type="source" position={Position.Right} id="output" className="!bg-rose-300 !w-3 !h-3 !border-2 !border-rose-500" />
    </div>
  );
}
