import { NODE_TYPE_INFO, type AgentNodeType } from '../../types/graph';

const NODE_ICONS: Record<string, string> = {
  llm_query: '🧠',
  input: '📥',
  output: '📤',
  tool_function: '🔧',
  conditional: '🔀',
  human_input: '✋',
  loop: '🔁',
  subgraph: '📦',
  knowledge_retrieval: '🗄️',
  note: '📝',
  orchestrator: '🎯',
};

interface NodePaletteProps {
  width: number;
}

export function NodePalette({ width }: NodePaletteProps) {
  const types = Object.entries(NODE_TYPE_INFO) as [AgentNodeType, (typeof NODE_TYPE_INFO)[AgentNodeType]][];
  const collapsed = width < 80;

  return (
    <div
      className="flex flex-col bg-slate-800 border-r border-slate-700 shrink-0 overflow-hidden"
      style={{ width }}
    >
      {collapsed ? (
        <div className="flex flex-col items-center gap-1 py-2">
          {types.map(([type]) => (
            <div
              key={type}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/agentnode', type);
                e.dataTransfer.effectAllowed = 'move';
              }}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-slate-700 cursor-grab text-base transition-colors"
              title={NODE_TYPE_INFO[type].displayName}
            >
              {NODE_ICONS[type]}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-1 p-2.5 overflow-y-auto">
          <h3 className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1 px-1">Nodes</h3>
          {types.map(([type, info]) => (
            <div
              key={type}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/agentnode', type);
                e.dataTransfer.effectAllowed = 'move';
              }}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-600 cursor-grab text-sm transition-colors group"
            >
              <span className="text-base w-5 text-center shrink-0">{NODE_ICONS[type]}</span>
              <span className="text-slate-200 group-hover:text-white truncate">{info.displayName}</span>
              <div
                className={`w-2.5 h-2.5 ml-auto shrink-0 ${info.shape === 'circle' ? 'rounded-full' : info.shape === 'diamond' ? 'rotate-45 rounded-sm' : 'rounded-sm'}`}
                style={{ backgroundColor: info.color }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
