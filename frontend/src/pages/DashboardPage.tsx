import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { graphsApi } from '../api/graphs';
import { PromptModal, ConfirmModal } from '../components/UI/Modal';
import { useToastStore } from '../components/UI/Toast';
import type { Graph } from '../types/graph';

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

function Spinner() {
  return (
    <svg className="animate-spin w-5 h-5 text-violet-400" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-20" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function DashboardPage() {
  const [graphs, setGraphs] = useState<Graph[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const navigate = useNavigate();
  const addToast = useToastStore((s) => s.addToast);

  const loadGraphs = async () => {
    setLoading(true);
    try {
      const list = await graphsApi.list();
      setGraphs(list);
    } catch {
      addToast('Failed to load agents', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadGraphs(); }, []);

  const handleCreate = async (name: string) => {
    try {
      const graph = await graphsApi.create(name);
      addToast(`Created "${name}"`, 'success');
      navigate(`/builder/${graph.id}`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to create', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await graphsApi.delete(deleteTarget.id);
      setGraphs((prev) => prev.filter((g) => g.id !== deleteTarget.id));
      addToast(`Deleted "${deleteTarget.name}"`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to delete', 'error');
    }
  };

  return (
    <div className="min-h-full bg-slate-900">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-violet-400">Agent Builder</h1>
            <p className="text-sm text-slate-400 mt-1">Visual agent workflow designer</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/orchestrator')}
              className="px-4 py-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm font-medium transition-colors"
            >
              Orchestrator
            </button>
            <button
              onClick={() => navigate('/agents')}
              className="px-4 py-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm font-medium transition-colors"
            >
              Agent Registry
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors shadow-lg shadow-violet-600/20"
            >
              + New Agent
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Spinner />
            <span className="ml-3 text-slate-400 text-sm">Loading agents...</span>
          </div>
        ) : graphs.length === 0 ? (
          <div className="text-center py-20 animate-fadeIn">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="1.5">
                <path d="M12 5v14M5 12h14" strokeLinecap="round" />
              </svg>
            </div>
            <p className="text-slate-400 mb-1 font-medium">No agents yet</p>
            <p className="text-sm text-slate-500 mb-6">Create your first agent to get started</p>
            <button
              onClick={() => setShowCreate(true)}
              className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors"
            >
              Create your first agent
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 animate-fadeIn">
            {graphs.map((g) => (
              <div
                key={g.id}
                onClick={() => navigate(`/builder/${g.id}`)}
                className="group bg-slate-800 border border-slate-700 rounded-xl p-5 hover:border-violet-500/50 hover:shadow-lg hover:shadow-violet-500/5 cursor-pointer transition-all duration-200"
              >
                <div className="flex items-start justify-between">
                  <h3 className="font-medium text-white truncate">{g.name}</h3>
                  <button
                    onClick={(e) => { e.stopPropagation(); setDeleteTarget({ id: g.id, name: g.name }); }}
                    className="opacity-0 group-hover:opacity-100 w-7 h-7 flex items-center justify-center rounded-md text-slate-500 hover:text-red-400 hover:bg-red-400/10 transition-all shrink-0 ml-2"
                    title="Delete"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6" />
                    </svg>
                  </button>
                </div>
                {g.description && (
                  <p className="text-sm text-slate-400 mt-2 line-clamp-2">{g.description}</p>
                )}
                <div className="flex items-center gap-3 mt-4">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-700/50 text-xs text-slate-400">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="4" /></svg>
                    {g.definition.nodes.length} nodes
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-700/50 text-xs text-slate-400">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14" /></svg>
                    {g.definition.edges.length} edges
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-3">
                  Updated {timeAgo(g.updated_at)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <PromptModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onSubmit={handleCreate}
        title="New Agent"
        placeholder="Enter agent name..."
        submitLabel="Create"
      />

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Agent"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This cannot be undone.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
