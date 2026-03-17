import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useGraphStore } from '../../stores/graphStore';
import { useExecutionStore } from '../../stores/executionStore';

export function LoopNode({ id, data, selected }: NodeProps) {
  const status = useGraphStore((s) => s.nodeStatuses[id]);
  const nodeOutput = useExecutionStore((s) => s.nodeOutputs[id]);

  let statusClass = 'border-cyan-400/60';
  if (status === 'running') statusClass = 'border-yellow-400 shadow-lg shadow-yellow-400/20 animate-pulse';
  else if (status === 'completed') statusClass = 'border-green-400 shadow-lg shadow-green-400/10';
  else if (status === 'failed') statusClass = 'border-red-400 shadow-lg shadow-red-400/10';

  const iterations = nodeOutput?.output
    ? (typeof nodeOutput.output === 'object'
        ? (nodeOutput.output as Record<string, unknown>).iterations
        : null)
    : null;

  const label = (data as Record<string, string>).label;

  return (
    <div
      className={`
        flex flex-col items-center justify-center
        w-36 h-20 rounded-xl
        bg-cyan-600/80 border-2 ${statusClass}
        text-white text-sm font-medium
        cursor-pointer select-none
        hover:border-cyan-300 hover:bg-cyan-600/90
        transition-all duration-150
        ${selected ? 'ring-2 ring-cyan-300' : ''}
      `}
      title={label}
    >
      <Handle type="target" position={Position.Left} id="input" className="!bg-cyan-300 !w-3 !h-3 !border-2 !border-cyan-500" />
      <div className="flex items-center gap-1.5">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-cyan-200/60 shrink-0">
          <path d="M17 1l4 4-4 4" /><path d="M3 11V9a4 4 0 014-4h14" />
          <path d="M7 23l-4-4 4-4" /><path d="M21 13v2a4 4 0 01-4 4H3" />
        </svg>
        <span className="truncate max-w-[70px]">{label}</span>
      </div>
      {iterations != null && (
        <span className="text-[10px] text-cyan-200/70 mt-0.5">{String(iterations)} iterations</span>
      )}
      <Handle type="source" position={Position.Right} id="output" className="!bg-cyan-300 !w-3 !h-3 !border-2 !border-cyan-500" />
    </div>
  );
}
