import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useNavigate } from 'react-router-dom';
import { useGraphStore } from '../../stores/graphStore';

export function SubgraphNode({ id, data, selected }: NodeProps) {
  const status = useGraphStore((s) => s.nodeStatuses[id]);
  const navigate = useNavigate();
  const config = (data as { config: Record<string, string> }).config;

  let statusClass = 'border-violet-400/60';
  if (status === 'running') statusClass = 'border-yellow-400 shadow-lg shadow-yellow-400/20 animate-pulse';
  else if (status === 'completed') statusClass = 'border-green-400 shadow-lg shadow-green-400/10';
  else if (status === 'failed') statusClass = 'border-red-400 shadow-lg shadow-red-400/10';

  const handleDoubleClick = () => {
    if (config.subgraph_id) {
      navigate(`/builder/${config.subgraph_id}`);
    }
  };

  const label = (data as Record<string, string>).label;

  return (
    <div
      onDoubleClick={handleDoubleClick}
      className={`
        flex flex-col items-center justify-center
        w-40 h-20 rounded-xl
        bg-violet-600/80 border-2 border-dashed ${statusClass}
        text-white text-sm font-medium
        cursor-pointer select-none
        hover:border-violet-300 hover:bg-violet-600/90
        transition-all duration-150
        ${selected ? 'ring-2 ring-violet-300' : ''}
      `}
      title={`${label} (double-click to open)`}
    >
      <Handle type="target" position={Position.Left} id="input" className="!bg-violet-300 !w-3 !h-3 !border-2 !border-violet-500" />
      <div className="flex items-center gap-1.5">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-violet-200/60 shrink-0">
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 3l-4 4-4-4" />
        </svg>
        <span className="truncate max-w-[80px]">{label}</span>
      </div>
      <span className="text-[10px] text-violet-300/60 mt-0.5">Subgraph</span>
      <Handle type="source" position={Position.Right} id="output" className="!bg-violet-300 !w-3 !h-3 !border-2 !border-violet-500" />
    </div>
  );
}
