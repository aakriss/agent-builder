import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGraphStore } from '../../stores/graphStore';
import { useAuthStore } from '../../stores/authStore';
import { graphsApi, type GraphVersion } from '../../api/graphs';
import { Modal, PromptModal } from '../UI/Modal';
import { useToastStore } from '../UI/Toast';
import type { GraphDefinition } from '../../types/graph';

export function Header() {
  const navigate = useNavigate();
  const { graphId, graphName, nodes, edges, setGraph, clearGraph } = useGraphStore();
  const { isAuthenticated, email, logout } = useAuthStore();
  const addToast = useToastStore((s) => s.addToast);
  const [saving, setSaving] = useState(false);
  const [showLoad, setShowLoad] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [showSaveAs, setShowSaveAs] = useState(false);
  const [graphs, setGraphs] = useState<{ id: string; name: string }[]>([]);
  const [versions, setVersions] = useState<GraphVersion[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toDefinition = (): GraphDefinition => ({
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.type || 'llm_query',
      label: (n.data as { label: string }).label,
      position_x: n.position.x,
      position_y: n.position.y,
      config: (n.data as { config: Record<string, unknown> }).config || {},
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      source_handle: e.sourceHandle || 'output',
      target: e.target,
      target_handle: e.targetHandle || 'input',
    })),
    variables: {},
  });

  const handleSave = async () => {
    if (!graphId) {
      setShowSaveAs(true);
      return;
    }
    setSaving(true);
    try {
      await graphsApi.update(graphId, { definition: toDefinition() });
      addToast('Saved successfully', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAs = async (name: string) => {
    setSaving(true);
    try {
      const graph = await graphsApi.create(name);
      const updated = await graphsApi.update(graph.id, { definition: toDefinition() });
      setGraph(updated.id, updated.name, nodes, edges);
      addToast(`Saved as "${name}"`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLoad = async () => {
    try {
      const list = await graphsApi.list();
      setGraphs(list);
      setShowLoad(true);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to load', 'error');
    }
  };

  const loadGraph = async (id: string) => {
    try {
      const graph = await graphsApi.get(id);
      const def = graph.definition;
      const flowNodes = def.nodes.map((n) => ({
        id: n.id,
        type: n.type,
        position: { x: n.position_x, y: n.position_y },
        data: { label: n.label, config: n.config },
      }));
      const flowEdges = def.edges.map((e) => ({
        id: e.id,
        source: e.source,
        sourceHandle: e.source_handle,
        target: e.target,
        targetHandle: e.target_handle,
      }));
      setGraph(graph.id, graph.name, flowNodes, flowEdges);
      setShowLoad(false);
      addToast(`Loaded "${graph.name}"`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to load', 'error');
    }
  };

  const handleShowVersions = async () => {
    if (!graphId) return;
    try {
      const v = await graphsApi.getVersions(graphId);
      setVersions(v);
      setShowVersions(true);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to load versions', 'error');
    }
  };

  const handleRestoreVersion = async (versionNumber: number) => {
    if (!graphId) return;
    try {
      const graph = await graphsApi.restoreVersion(graphId, versionNumber);
      const def = graph.definition;
      const flowNodes = def.nodes.map((n) => ({
        id: n.id,
        type: n.type,
        position: { x: n.position_x, y: n.position_y },
        data: { label: n.label, config: n.config },
      }));
      const flowEdges = def.edges.map((e) => ({
        id: e.id,
        source: e.source,
        sourceHandle: e.source_handle,
        target: e.target,
        targetHandle: e.target_handle,
      }));
      setGraph(graph.id, graph.name, flowNodes, flowEdges);
      setShowVersions(false);
      addToast(`Restored to v${versionNumber}`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Restore failed', 'error');
    }
  };

  const handleExport = async () => {
    if (!graphId) return;
    try {
      const data = await graphsApi.exportGraph(graphId);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${graphName.replace(/\s+/g, '_')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('Exported successfully', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const graph = await graphsApi.importGraph({
        name: data.name || file.name.replace('.json', ''),
        description: data.description,
        definition: data.definition,
      });
      addToast(`Imported "${graph.name}"`, 'success');
      navigate(`/builder/${graph.id}`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Import failed', 'error');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="bg-slate-800 border-b border-slate-700 px-4 py-2 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <h1
          className="text-lg font-bold text-violet-400 cursor-pointer hover:text-violet-300 transition-colors shrink-0"
          onClick={() => navigate('/')}
        >
          Agent Builder
        </h1>
        <div className="w-px h-5 bg-slate-700 shrink-0" />
        <span className="text-sm text-slate-300 truncate" title={graphName}>{graphName}</span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={() => navigate('/')}
          className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
        >
          Dashboard
        </button>
        <button
          onClick={() => navigate('/orchestrator')}
          className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
        >
          Orchestrator
        </button>
        <button
          onClick={() => navigate('/agents')}
          className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
        >
          Agents
        </button>
        <button
          onClick={() => { clearGraph(); navigate('/builder'); }}
          className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
        >
          New
        </button>
        <button
          onClick={handleLoad}
          className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
        >
          Load
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-3 py-1.5 rounded-lg text-xs bg-violet-600 hover:bg-violet-500 text-white font-medium disabled:opacity-50 transition-colors flex items-center gap-1.5"
        >
          {saving && (
            <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-30" />
              <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          )}
          {saving ? 'Saving' : 'Save'}
        </button>
        {graphId && (
          <>
            <button
              onClick={handleShowVersions}
              className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
            >
              Versions
            </button>
            <button
              onClick={handleExport}
              className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
            >
              Export
            </button>
          </>
        )}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
        >
          Import
        </button>
        <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleImport} />

        <div className="w-px h-5 bg-slate-700 mx-1" />
        {isAuthenticated ? (
          <>
            <span className="text-xs text-slate-400 max-w-[120px] truncate" title={email || ''}>{email}</span>
            <button
              onClick={() => { logout(); navigate('/'); }}
              className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
            >
              Logout
            </button>
          </>
        ) : (
          <button
            onClick={() => navigate('/login')}
            className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
          >
            Login
          </button>
        )}
      </div>

      {/* Load Agent Modal */}
      <Modal open={showLoad} onClose={() => setShowLoad(false)} title="Load Agent" width="w-96">
        {graphs.length === 0 ? (
          <p className="text-slate-500 text-sm text-center py-4">No saved agents</p>
        ) : (
          <div className="space-y-1">
            {graphs.map((g) => (
              <button
                key={g.id}
                onClick={() => loadGraph(g.id)}
                className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-slate-700 text-sm text-slate-200 transition-colors"
              >
                {g.name}
              </button>
            ))}
          </div>
        )}
      </Modal>

      {/* Version History Modal */}
      <Modal open={showVersions} onClose={() => setShowVersions(false)} title="Version History" width="w-[28rem]">
        {versions.length === 0 ? (
          <p className="text-slate-500 text-sm text-center py-4">No versions yet. Save the graph to create versions.</p>
        ) : (
          <div className="space-y-1">
            {versions.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-slate-700 text-sm transition-colors"
              >
                <div>
                  <span className="text-white font-medium">v{v.version_number}</span>
                  <span className="text-slate-400 ml-3 text-xs">
                    {new Date(v.created_at).toLocaleString()}
                  </span>
                </div>
                <button
                  onClick={() => handleRestoreVersion(v.version_number)}
                  className="px-3 py-1 rounded-lg text-xs bg-violet-600 hover:bg-violet-500 text-white font-medium transition-colors"
                >
                  Restore
                </button>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Save As Modal */}
      <PromptModal
        open={showSaveAs}
        onClose={() => setShowSaveAs(false)}
        onSubmit={handleSaveAs}
        title="Save Agent"
        placeholder="Enter agent name..."
        defaultValue={graphName}
        submitLabel="Save"
      />
    </div>
  );
}
