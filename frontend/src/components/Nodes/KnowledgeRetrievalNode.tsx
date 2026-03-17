import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useGraphStore } from '../../stores/graphStore';

export function KnowledgeRetrievalNode({ id, data, selected }: NodeProps) {
  const status = useGraphStore((s) => s.nodeStatuses[id]);

  let statusClass = 'border-teal-400/60';
  if (status === 'running') statusClass = 'border-yellow-400 shadow-lg shadow-yellow-400/20 animate-pulse';
  else if (status === 'completed') statusClass = 'border-green-400 shadow-lg shadow-green-400/10';
  else if (status === 'failed') statusClass = 'border-red-400 shadow-lg shadow-red-400/10';

  const label = (data as Record<string, string>).label;

  return (
    <div
      className={`
        flex items-center justify-center gap-1.5
        w-40 h-16 rounded-xl
        bg-teal-600/80 border-2 ${statusClass}
        text-white text-sm font-medium
        cursor-pointer select-none
        hover:border-teal-300 hover:bg-teal-600/90
        transition-all duration-150
        ${selected ? 'ring-2 ring-teal-300' : ''}
      `}
      title={label}
    >
      <Handle type="target" position={Position.Left} id="input" className="!bg-teal-300 !w-3 !h-3 !border-2 !border-teal-500" />
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-teal-200/60 shrink-0">
        <ellipse cx="12" cy="5" rx="9" ry="3" />
        <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
        <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
      </svg>
      <span className="truncate max-w-[90px]">{label}</span>
      <Handle type="source" position={Position.Right} id="output" className="!bg-teal-300 !w-3 !h-3 !border-2 !border-teal-500" />
    </div>
  );
}
