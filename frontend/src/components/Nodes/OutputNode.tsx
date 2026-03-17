import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useGraphStore } from '../../stores/graphStore';

export function OutputNode({ id, data, selected }: NodeProps) {
  const status = useGraphStore((s) => s.nodeStatuses[id]);

  let statusClass = 'border-blue-400/60';
  if (status === 'running') statusClass = 'border-yellow-400 shadow-lg shadow-yellow-400/20 animate-pulse';
  else if (status === 'completed') statusClass = 'border-green-400 shadow-lg shadow-green-400/10';
  else if (status === 'failed') statusClass = 'border-red-400 shadow-lg shadow-red-400/10';

  const label = (data as Record<string, string>).label;

  return (
    <div
      className={`
        flex items-center justify-center gap-1.5
        w-36 h-16 rounded-xl
        bg-blue-600/80 border-2 ${statusClass}
        text-white text-sm font-medium
        cursor-pointer select-none
        hover:border-blue-300 hover:bg-blue-600/90
        transition-all duration-150
        ${selected ? 'ring-2 ring-blue-300' : ''}
      `}
      title={label}
    >
      <Handle type="target" position={Position.Left} id="input" className="!bg-blue-300 !w-3 !h-3 !border-2 !border-blue-500" />
      <span className="truncate max-w-[80px]">{label}</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-blue-200/60 shrink-0">
        <path d="M12 19V5M5 12l7 7 7-7" />
      </svg>
    </div>
  );
}
