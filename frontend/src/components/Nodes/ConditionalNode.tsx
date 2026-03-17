import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useGraphStore } from '../../stores/graphStore';

export function ConditionalNode({ id, data, selected }: NodeProps) {
  const status = useGraphStore((s) => s.nodeStatuses[id]);

  let statusClass = 'border-amber-400/60';
  if (status === 'running') statusClass = 'border-yellow-400 shadow-lg shadow-yellow-400/20 animate-pulse';
  else if (status === 'completed') statusClass = 'border-green-400 shadow-lg shadow-green-400/10';
  else if (status === 'failed') statusClass = 'border-red-400 shadow-lg shadow-red-400/10';

  const label = (data as Record<string, string>).label;

  return (
    <div
      className={`
        flex flex-col items-center justify-center
        w-40 h-20 rounded-lg
        bg-amber-600/80 border-2 ${statusClass}
        text-white text-sm font-medium
        cursor-pointer select-none
        hover:border-amber-300 hover:bg-amber-600/90
        transition-all duration-150
        ${selected ? 'ring-2 ring-amber-300' : ''}
      `}
      style={{ clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)' }}
      title={label}
    >
      <Handle type="target" position={Position.Left} id="input" className="!bg-amber-300 !w-3 !h-3 !border-2 !border-amber-500" />
      <span className="px-2 truncate text-xs">{label}</span>
      <Handle type="source" position={Position.Right} id="true" className="!bg-green-400 !w-3 !h-3 !border-2 !border-green-600" style={{ top: '30%' }} />
      <Handle type="source" position={Position.Right} id="false" className="!bg-red-400 !w-3 !h-3 !border-2 !border-red-600" style={{ top: '70%' }} />
    </div>
  );
}
