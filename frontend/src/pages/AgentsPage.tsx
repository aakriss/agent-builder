import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { agentsApi, type AgentSummary } from '../api/agents';
import { useToastStore } from '../components/UI/Toast';

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

const CAPABILITY_COLORS: Record<string, string> = {
  'LLM Reasoning': 'bg-violet-500/20 text-violet-300 border-violet-500/30',
  'Code Execution': 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  'Knowledge Retrieval': 'bg-teal-500/20 text-teal-300 border-teal-500/30',
  'Sub-agent Delegation': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  'Task Orchestration': 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  'Human-in-the-Loop': 'bg-pink-500/20 text-pink-300 border-pink-500/30',
  'Conditional Logic': 'bg-sky-500/20 text-sky-300 border-sky-500/30',
  'Iteration': 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
};

const STATUS_DOT: Record<string, string> = {
  running: 'bg-yellow-400 animate-pulse',
  completed: 'bg-green-400',
  failed: 'bg-red-400',
  pending: 'bg-slate-400',
};

export function AgentsPage() {
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const addToast = useToastStore((s) => s.addToast);

  useEffect(() => {
    setLoading(true);
    agentsApi.list()
      .then(setAgents)
      .catch(() => addToast('Failed to load agents', 'error'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = agents.filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase()) ||
    a.capabilities.some((c) => c.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="min-h-full bg-slate-900">
      {/* Header */}
      <div className="bg-slate-800 border-b border-slate-700 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1
            className="text-lg font-bold text-violet-400 cursor-pointer hover:text-violet-300 transition-colors"
            onClick={() => navigate('/')}
          >
            Agent Builder
          </h1>
          <div className="w-px h-5 bg-slate-700" />
          <span className="text-sm text-slate-300 font-medium">Agent Registry</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => navigate('/')} className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors">
            Dashboard
          </button>
          <button onClick={() => navigate('/orchestrator')} className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors">
            Orchestrator
          </button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-8">
        {/* Search */}
        <div className="mb-6">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search agents by name or capability..."
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 transition-colors"
          />
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <svg className="animate-spin w-5 h-5 text-violet-400" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
              <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <span className="ml-3 text-slate-400 text-sm">Loading agents...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-slate-400 font-medium">No agents found</p>
            <p className="text-sm text-slate-500 mt-1">
              {search ? 'Try a different search term' : 'Create an agent in the builder to see it here'}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((agent) => (
              <div
                key={agent.id}
                onClick={() => navigate(`/builder/${agent.id}`)}
                className="group bg-slate-800 border border-slate-700 rounded-xl p-5 hover:border-violet-500/50 hover:shadow-lg hover:shadow-violet-500/5 cursor-pointer transition-all duration-200"
              >
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-medium text-white truncate">{agent.name}</h3>
                  {agent.last_execution && (
                    <div className={`w-2.5 h-2.5 rounded-full shrink-0 mt-1.5 ml-2 ${STATUS_DOT[agent.last_execution.status] || STATUS_DOT.pending}`} title={`Last run: ${agent.last_execution.status}`} />
                  )}
                </div>

                {agent.description && (
                  <p className="text-sm text-slate-400 mb-3 line-clamp-2">{agent.description}</p>
                )}

                {/* Capabilities */}
                {agent.capabilities.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {agent.capabilities.map((cap) => (
                      <span
                        key={cap}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${CAPABILITY_COLORS[cap] || 'bg-slate-600/20 text-slate-400 border-slate-600/30'}`}
                      >
                        {cap}
                      </span>
                    ))}
                  </div>
                )}

                {/* Stats */}
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span>{agent.node_count} nodes</span>
                  <span>{agent.edge_count} edges</span>
                </div>

                {/* Last execution */}
                <div className="mt-2 text-xs text-slate-500">
                  {agent.last_execution ? (
                    <span>
                      Last run: <span className={agent.last_execution.status === 'completed' ? 'text-green-400' : agent.last_execution.status === 'failed' ? 'text-red-400' : 'text-yellow-400'}>
                        {agent.last_execution.status}
                      </span> {timeAgo(agent.last_execution.started_at)}
                    </span>
                  ) : (
                    <span>Never executed</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
