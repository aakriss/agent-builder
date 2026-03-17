import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOrchestratorStore } from '../stores/orchestratorStore';
import { connectOrchestratorWS } from '../api/orchestrator';
import { ExecutionTree } from '../components/Orchestrator/ExecutionTree';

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

const STATUS_BADGE: Record<string, string> = {
  running: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  completed: 'bg-green-500/20 text-green-400 border-green-500/30',
  failed: 'bg-red-500/20 text-red-400 border-red-500/30',
  pending: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
};

const FILTERS = [
  { label: 'All', value: null },
  { label: 'Running', value: 'running' },
  { label: 'Completed', value: 'completed' },
  { label: 'Failed', value: 'failed' },
];

export function OrchestratorPage() {
  const navigate = useNavigate();
  const { runs, loading, filter, selectedTreeRunId, treeData, fetchRuns, setFilter, setSelectedTreeRunId, updateFromWS } = useOrchestratorStore();
  const wsRef = useRef<{ close: () => void } | null>(null);

  useEffect(() => {
    fetchRuns(filter || undefined);

    wsRef.current = connectOrchestratorWS((event) => {
      updateFromWS(event);
    });

    // Poll every 5s for running executions
    const interval = setInterval(() => {
      fetchRuns(filter || undefined);
    }, 5000);

    return () => {
      wsRef.current?.close();
      clearInterval(interval);
    };
  }, [filter]);

  const childCount = (run: typeof runs[0]): number => {
    let count = run.children.length;
    for (const c of run.children) count += childCount(c);
    return count;
  };

  return (
    <div className="min-h-full bg-slate-900 flex flex-col">
      {/* Header */}
      <div className="bg-slate-800 border-b border-slate-700 px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <h1
            className="text-lg font-bold text-violet-400 cursor-pointer hover:text-violet-300 transition-colors"
            onClick={() => navigate('/')}
          >
            Agent Builder
          </h1>
          <div className="w-px h-5 bg-slate-700" />
          <span className="text-sm text-slate-300 font-medium">Orchestrator Dashboard</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => navigate('/')} className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors">
            Dashboard
          </button>
          <button onClick={() => navigate('/agents')} className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors">
            Agents
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left: Run List */}
        <div className="w-[420px] border-r border-slate-700 flex flex-col shrink-0">
          {/* Filters */}
          <div className="px-4 py-3 border-b border-slate-700 flex items-center gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.label}
                onClick={() => setFilter(f.value)}
                className={`px-3 py-1.5 rounded-lg text-xs transition-colors ${
                  filter === f.value
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-700 text-slate-400 hover:bg-slate-600 hover:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
            <button
              onClick={() => fetchRuns(filter || undefined)}
              className="ml-auto px-3 py-1.5 rounded-lg text-xs bg-slate-700 text-slate-400 hover:bg-slate-600 transition-colors"
            >
              Refresh
            </button>
          </div>

          {/* Run list */}
          <div className="flex-1 overflow-y-auto">
            {loading && runs.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <svg className="animate-spin w-5 h-5 text-violet-400" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
                  <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
                <span className="ml-3 text-slate-400 text-sm">Loading runs...</span>
              </div>
            ) : runs.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-slate-500 text-sm">No execution runs found</p>
                <p className="text-slate-600 text-xs mt-1">Execute an agent to see runs here</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-700/50">
                {runs.map((run) => (
                  <button
                    key={run.id}
                    onClick={() => setSelectedTreeRunId(run.id)}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-800/50 transition-colors ${
                      selectedTreeRunId === run.id ? 'bg-slate-800 border-l-2 border-violet-500' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-white truncate">{run.graph_name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${STATUS_BADGE[run.status] || STATUS_BADGE.pending}`}>
                        {run.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span>{timeAgo(run.started_at)}</span>
                      {run.total_steps > 0 && (
                        <span>{run.completed_steps}/{run.total_steps} steps</span>
                      )}
                      {childCount(run) > 0 && (
                        <span className="text-violet-400">{childCount(run)} sub-agent{childCount(run) > 1 ? 's' : ''}</span>
                      )}
                    </div>
                    {run.total_steps > 0 && (
                      <div className="mt-1.5 h-1 bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            run.status === 'failed' ? 'bg-red-500' : run.status === 'completed' ? 'bg-green-500' : 'bg-yellow-500'
                          }`}
                          style={{ width: `${run.total_steps > 0 ? (run.completed_steps / run.total_steps) * 100 : 0}%` }}
                        />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Tree Visualization */}
        <div className="flex-1 flex flex-col">
          {treeData ? (
            <>
              <div className="px-4 py-2 border-b border-slate-700 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-white">{treeData.graph_name}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${STATUS_BADGE[treeData.status] || STATUS_BADGE.pending}`}>
                    {treeData.status}
                  </span>
                </div>
                <button
                  onClick={() => setSelectedTreeRunId(null)}
                  className="text-xs text-slate-400 hover:text-white transition-colors"
                >
                  Close
                </button>
              </div>
              <div className="flex-1">
                <ExecutionTree tree={treeData} />
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="1.5">
                    <circle cx="12" cy="5" r="3" />
                    <circle cx="5" cy="19" r="3" />
                    <circle cx="19" cy="19" r="3" />
                    <path d="M12 8v3M9.5 14l-3 3M14.5 14l3 3" strokeLinecap="round" />
                  </svg>
                </div>
                <p className="text-slate-400 font-medium">Select a run to view the execution tree</p>
                <p className="text-sm text-slate-500 mt-1">See how tasks are delegated across agents in real-time</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
