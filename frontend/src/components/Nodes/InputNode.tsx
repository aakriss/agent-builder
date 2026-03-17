import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useGraphStore } from '../../stores/graphStore';

export function InputNode({ id, data, selected }: NodeProps) {
  const status = useGraphStore((s) => s.nodeStatuses[id]);

  let statusClass = 'border-green-400/60';
  if (status === 'running') statusClass = 'border-yellow-400 shadow-lg shadow-yellow-400/20 animate-pulse';
  else if (status === 'completed') statusClass = 'border-green-400 shadow-lg shadow-green-400/10';
  else if (status === 'failed') statusClass = 'border-red-400 shadow-lg shadow-red-400/10';

  const label = (data as Record<string, string>).label;

  return (
    <div
      className={`
        flex items-center justify-center gap-1.5
        w-36 h-16 rounded-xl
        bg-green-600/80 border-2 ${statusClass}
        text-white text-sm font-medium
        cursor-pointer select-none
        hover:border-green-300 hover:bg-green-600/90
        transition-all duration-150
        ${selected ? 'ring-2 ring-green-300' : ''}
      `}
      title={label}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-green-200/60 shrink-0">
        <path d="M12 5v14M5 12l7-7 7 7" />
      </svg>
      <span className="truncate max-w-[80px]">{label}</span>
      <Handle type="source" position={Position.Right} id="output" className="!bg-green-300 !w-3 !h-3 !border-2 !border-green-500" />
    </div>
  );
}
