import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useGraphStore } from '../../stores/graphStore';

export function ToolNode({ id, data, selected }: NodeProps) {
  const status = useGraphStore((s) => s.nodeStatuses[id]);

  let statusClass = 'border-orange-400/60';
  if (status === 'running') statusClass = 'border-yellow-400 shadow-lg shadow-yellow-400/20 animate-pulse';
  else if (status === 'completed') statusClass = 'border-green-400 shadow-lg shadow-green-400/10';
  else if (status === 'failed') statusClass = 'border-red-400 shadow-lg shadow-red-400/10';

  const label = (data as Record<string, string>).label;

  return (
    <div
      className={`
        flex items-center justify-center gap-1.5
        w-36 h-16 rounded-xl
        bg-orange-600/80 border-2 ${statusClass}
        text-white text-sm font-medium
        cursor-pointer select-none
        hover:border-orange-300 hover:bg-orange-600/90
        transition-all duration-150
        ${selected ? 'ring-2 ring-orange-300' : ''}
      `}
      title={label}
    >
      <Handle type="target" position={Position.Left} id="input" className="!bg-orange-300 !w-3 !h-3 !border-2 !border-orange-500" />
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-orange-200/60 shrink-0">
        <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />
      </svg>
      <span className="truncate max-w-[70px]">{label}</span>
      <Handle type="source" position={Position.Right} id="output" className="!bg-orange-300 !w-3 !h-3 !border-2 !border-orange-500" />
    </div>
  );
}
