import { type NodeProps } from '@xyflow/react';

export function NoteNode({ data, selected }: NodeProps) {
  const label = (data as Record<string, string>).label;
  const config = (data as Record<string, Record<string, string>>).config;
  const text = config?.text || '';

  return (
    <div
      className={`
        flex flex-col gap-1 px-3 py-2
        min-w-[120px] max-w-[240px] rounded-lg
        bg-slate-700/50 border border-dashed border-slate-500/60
        text-slate-300 text-xs
        cursor-pointer select-none
        hover:border-slate-400/80 hover:bg-slate-700/70
        transition-all duration-150
        ${selected ? 'ring-2 ring-slate-400' : ''}
      `}
      title={text || label}
    >
      <div className="flex items-center gap-1.5">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-400 shrink-0">
          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
        <span className="font-medium text-slate-200">{label}</span>
      </div>
      {text && <p className="text-slate-400 leading-tight whitespace-pre-wrap">{text}</p>}
    </div>
  );
}
