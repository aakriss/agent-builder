import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useGraphStore } from '../../stores/graphStore';

export function LLMQueryNode({ id, data, selected }: NodeProps) {
  const status = useGraphStore((s) => s.nodeStatuses[id]);

  let statusRing = '';
  if (status === 'running') statusRing = 'ring-2 ring-yellow-400/80 shadow-lg shadow-yellow-400/20 animate-pulse';
  else if (status === 'completed') statusRing = 'ring-2 ring-green-400/80 shadow-lg shadow-green-400/10';
  else if (status === 'failed') statusRing = 'ring-2 ring-red-400/80 shadow-lg shadow-red-400/10';

  const label = (data as Record<string, string>).label;

  return (
    <div
      className={`
        flex items-center justify-center
        w-32 h-32 rounded-full
        bg-violet-600/80 border-2 border-violet-400/60
        text-white text-sm font-medium text-center
        cursor-pointer select-none
        hover:border-violet-300 hover:bg-violet-600/90
        transition-all duration-150
        ${selected ? 'ring-2 ring-violet-300 border-violet-300' : ''}
        ${statusRing}
      `}
      title={label}
    >
      <Handle type="target" position={Position.Left} id="input" className="!bg-violet-300 !w-3 !h-3 !border-2 !border-violet-500" />
      <div className="px-3 flex flex-col items-center gap-0.5">
        <span className="text-[10px] text-violet-200/60 uppercase tracking-wide">LLM</span>
        <span className="truncate max-w-[90px]">{label}</span>
      </div>
      <Handle type="source" position={Position.Right} id="output" className="!bg-violet-300 !w-3 !h-3 !border-2 !border-violet-500" />
    </div>
  );
}
