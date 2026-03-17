import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useGraphStore } from '../../stores/graphStore';

export function HumanInputNode({ id, data, selected }: NodeProps) {
  const status = useGraphStore((s) => s.nodeStatuses[id]);

  let statusClass = 'border-pink-400/60';
  if (status === 'running') statusClass = 'border-yellow-400 shadow-lg shadow-yellow-400/20 animate-pulse';
  else if (status === 'completed') statusClass = 'border-green-400 shadow-lg shadow-green-400/10';
  else if (status === 'failed') statusClass = 'border-red-400 shadow-lg shadow-red-400/10';

  const label = (data as Record<string, string>).label;

  return (
    <div
      className={`
        flex items-center justify-center gap-1.5
        w-44 h-16 rounded-xl
        bg-pink-600/80 border-2 ${statusClass}
        text-white text-sm font-medium
        cursor-pointer select-none
        hover:border-pink-300 hover:bg-pink-600/90
        transition-all duration-150
        ${selected ? 'ring-2 ring-pink-300' : ''}
      `}
      title={label}
    >
      <Handle type="target" position={Position.Left} id="input" className="!bg-pink-300 !w-3 !h-3 !border-2 !border-pink-500" />
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-pink-200/60 shrink-0">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      <span className="truncate max-w-[90px]">{label}</span>
      <Handle type="source" position={Position.Right} id="output" className="!bg-pink-300 !w-3 !h-3 !border-2 !border-pink-500" />
    </div>
  );
}
