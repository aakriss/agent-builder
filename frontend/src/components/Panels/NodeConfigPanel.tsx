import { useState, useEffect } from 'react';
import { useGraphStore } from '../../stores/graphStore';
import { graphsApi } from '../../api/graphs';
import type { NodeConfig } from '../../types/graph';

interface NodeConfigPanelProps {
  width: number;
}

export function NodeConfigPanel({ width }: NodeConfigPanelProps) {
  const { nodes, selectedNodeId, updateNodeConfig, updateNodeLabel, deleteNode } = useGraphStore();
  const node = nodes.find((n) => n.id === selectedNodeId);
  const [graphs, setGraphs] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (node?.type === 'subgraph' || node?.type === 'orchestrator') {
      graphsApi.list().then((list) => setGraphs(list.map((g) => ({ id: g.id, name: g.name })))).catch(() => {});
    }
  }, [node?.type]);

  if (!node) {
    return (
      <div className="bg-slate-800 border-l border-slate-700 p-4 text-slate-500 text-sm" style={{ width }}>
        Select a node to configure
      </div>
    );
  }

  const config = (node.data as { config: NodeConfig }).config;
  const label = (node.data as { label: string }).label;

  const update = (partial: Partial<NodeConfig>) => {
    updateNodeConfig(node.id, { ...config, ...partial });
  };

  const typeLabels: Record<string, string> = {
    llm_query: 'LLM Query',
    input: 'Input',
    output: 'Output',
    tool_function: 'Tool / Function',
    conditional: 'Conditional',
    loop: 'Loop',
    human_input: 'Human Input',
    subgraph: 'Subgraph',
    knowledge_retrieval: 'Knowledge Retrieval',
    note: 'Note',
    orchestrator: 'Orchestrator',
  };

  return (
    <div className="bg-slate-800 border-l border-slate-700 p-4 flex flex-col gap-3 overflow-y-auto" style={{ width }}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
          {typeLabels[node.type || ''] || node.type}
        </h3>
        <button
          onClick={() => deleteNode(node.id)}
          className="text-xs text-red-400 hover:text-red-300"
        >
          Delete
        </button>
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-slate-400">Label</span>
        <input
          value={label}
          onChange={(e) => updateNodeLabel(node.id, e.target.value)}
          className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
        />
      </label>

      {node.type === 'llm_query' && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Model</span>
            <select
              value={config.model || 'claude-sonnet-4-20250514'}
              onChange={(e) => update({ model: e.target.value })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            >
              <option value="claude-sonnet-4-20250514">Sonnet 4</option>
              <option value="claude-opus-4-20250514">Opus 4</option>
              <option value="claude-haiku-4-5-20251001">Haiku 4.5</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">System Prompt</span>
            <textarea
              value={config.system_prompt || ''}
              onChange={(e) => update({ system_prompt: e.target.value })}
              rows={3}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white resize-y"
              placeholder="You are a helpful assistant..."
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">User Prompt Template</span>
            <textarea
              value={config.user_prompt_template || ''}
              onChange={(e) => update({ user_prompt_template: e.target.value })}
              rows={3}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white resize-y"
              placeholder="{'{{ input }}'}"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Temperature: {config.temperature ?? 1.0}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={config.temperature ?? 1.0}
              onChange={(e) => update({ temperature: parseFloat(e.target.value) })}
              className="accent-violet-500"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Max Tokens</span>
            <input
              type="number"
              value={config.max_tokens || 4096}
              onChange={(e) => update({ max_tokens: parseInt(e.target.value) || 4096 })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            />
          </label>
        </>
      )}

      {node.type === 'input' && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Variable Name</span>
            <input
              value={config.variable_name || 'input'}
              onChange={(e) => update({ variable_name: e.target.value })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Description</span>
            <input
              value={config.description || ''}
              onChange={(e) => update({ description: e.target.value })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
              placeholder="What this input expects..."
            />
          </label>
        </>
      )}

      {node.type === 'tool_function' && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Tool</span>
            <select
              value={(config as Record<string, unknown>).tool_name as string || ''}
              onChange={(e) => update({ tool_name: e.target.value } as Partial<NodeConfig>)}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            >
              <option value="">Custom Code</option>
              <option value="web_search">Web Search</option>
              <option value="python_exec">Python Execute</option>
              <option value="http_request">HTTP Request</option>
            </select>
          </label>

          {(config as Record<string, unknown>).tool_name === 'web_search' && (
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-400">Query (use {'{{ input }}'} for dynamic)</span>
              <input
                value={((config as Record<string, unknown>).tool_params as Record<string, string>)?.query || ''}
                onChange={(e) => update({ tool_params: { query: e.target.value } } as Partial<NodeConfig>)}
                className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
                placeholder="Search query..."
              />
            </label>
          )}

          {(config as Record<string, unknown>).tool_name === 'http_request' && (
            <>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Method</span>
                <select
                  value={((config as Record<string, unknown>).tool_params as Record<string, string>)?.method || 'GET'}
                  onChange={(e) => update({ tool_params: { ...((config as Record<string, unknown>).tool_params as Record<string, string> || {}), method: e.target.value } } as Partial<NodeConfig>)}
                  className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
                >
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="DELETE">DELETE</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">URL</span>
                <input
                  value={((config as Record<string, unknown>).tool_params as Record<string, string>)?.url || ''}
                  onChange={(e) => update({ tool_params: { ...((config as Record<string, unknown>).tool_params as Record<string, string> || {}), url: e.target.value } } as Partial<NodeConfig>)}
                  className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
                  placeholder="https://..."
                />
              </label>
            </>
          )}

          {(config as Record<string, unknown>).tool_name === 'python_exec' && (
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-400">Python Code</span>
              <textarea
                value={((config as Record<string, unknown>).tool_params as Record<string, string>)?.code || ''}
                onChange={(e) => update({ tool_params: { code: e.target.value } } as Partial<NodeConfig>)}
                rows={6}
                className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white font-mono resize-y"
                placeholder="print('Hello')"
              />
            </label>
          )}

          {!(config as Record<string, unknown>).tool_name && (
            <>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Code</span>
                <textarea
                  value={config.code || ''}
                  onChange={(e) => update({ code: e.target.value })}
                  rows={6}
                  className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white font-mono resize-y"
                  placeholder="print(upstream_text)"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Timeout (seconds)</span>
                <input
                  type="number"
                  value={config.timeout_seconds || 30}
                  onChange={(e) => update({ timeout_seconds: parseInt(e.target.value) || 30 })}
                  className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
                />
              </label>
            </>
          )}
        </>
      )}

      {node.type === 'conditional' && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Condition Type</span>
            <select
              value={config.condition_type || 'contains'}
              onChange={(e) => update({ condition_type: e.target.value as NodeConfig['condition_type'] })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            >
              <option value="contains">Contains</option>
              <option value="regex">Regex</option>
              <option value="python_expression">Python Expression</option>
              <option value="llm_judge">LLM Judge</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Condition Value</span>
            <textarea
              value={config.condition_value || ''}
              onChange={(e) => update({ condition_value: e.target.value })}
              rows={3}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white font-mono resize-y"
              placeholder="e.g. yes"
            />
          </label>
        </>
      )}

      {node.type === 'loop' && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Loop Type</span>
            <select
              value={config.loop_type || 'for_each'}
              onChange={(e) => update({ loop_type: e.target.value as NodeConfig['loop_type'] })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            >
              <option value="for_each">For Each</option>
              <option value="while">While</option>
              <option value="map">Map</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Max Iterations</span>
            <input
              type="number"
              value={config.max_iterations || 10}
              onChange={(e) => update({ max_iterations: parseInt(e.target.value) || 10 })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            />
          </label>
          {config.loop_type === 'while' && (
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-400">Condition Expression</span>
              <textarea
                value={config.condition_expression || ''}
                onChange={(e) => update({ condition_expression: e.target.value })}
                rows={2}
                className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white font-mono resize-y"
                placeholder="iteration < 5"
              />
            </label>
          )}
          {(config.loop_type === 'for_each' || config.loop_type === 'map') && (
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-400">Items Expression</span>
              <input
                value={config.items_expression || ''}
                onChange={(e) => update({ items_expression: e.target.value })}
                className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
                placeholder="JSON array or newline-separated"
              />
            </label>
          )}
        </>
      )}

      {node.type === 'human_input' && (
        <label className="flex flex-col gap-1">
          <span className="text-xs text-slate-400">Prompt Message</span>
          <textarea
            value={config.prompt_message || 'Please provide input:'}
            onChange={(e) => update({ prompt_message: e.target.value })}
            rows={3}
            className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white resize-y"
          />
        </label>
      )}

      {node.type === 'knowledge_retrieval' && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Provider</span>
            <select
              value={config.provider || 'chromadb'}
              onChange={(e) => update({ provider: e.target.value })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            >
              <option value="chromadb">ChromaDB</option>
              <option value="pinecone">Pinecone</option>
              <option value="weaviate">Weaviate</option>
              <option value="qdrant">Qdrant</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Collection Name</span>
            <input
              value={config.collection_name || 'default'}
              onChange={(e) => update({ collection_name: e.target.value })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
              placeholder="my_documents"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Query Template</span>
            <textarea
              value={config.query_template || ''}
              onChange={(e) => update({ query_template: e.target.value })}
              rows={3}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white resize-y"
              placeholder="{'{{ input }}'}"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Top K Results</span>
            <input
              type="number"
              value={config.top_k || 5}
              onChange={(e) => update({ top_k: parseInt(e.target.value) || 5 })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            />
          </label>
        </>
      )}

      {node.type === 'note' && (
        <label className="flex flex-col gap-1">
          <span className="text-xs text-slate-400">Note Text</span>
          <textarea
            value={config.text || ''}
            onChange={(e) => update({ text: e.target.value })}
            rows={4}
            className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white resize-y"
            placeholder="Add a note or annotation..."
          />
        </label>
      )}

      {node.type === 'orchestrator' && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Task Prompt Template</span>
            <textarea
              value={config.task_prompt_template || ''}
              onChange={(e) => update({ task_prompt_template: e.target.value })}
              rows={3}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white resize-y"
              placeholder="Describe the task to orchestrate..."
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Decomposition Model</span>
            <select
              value={config.decomposition_model || 'claude-sonnet-4-20250514'}
              onChange={(e) => update({ decomposition_model: e.target.value })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            >
              <option value="claude-sonnet-4-20250514">Sonnet 4</option>
              <option value="claude-opus-4-20250514">Opus 4</option>
              <option value="claude-haiku-4-5-20251001">Haiku 4.5</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Synthesis Model</span>
            <select
              value={config.synthesis_model || 'claude-sonnet-4-20250514'}
              onChange={(e) => update({ synthesis_model: e.target.value })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            >
              <option value="claude-sonnet-4-20250514">Sonnet 4</option>
              <option value="claude-opus-4-20250514">Opus 4</option>
              <option value="claude-haiku-4-5-20251001">Haiku 4.5</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Max Parallel Tasks</span>
            <input
              type="number"
              value={config.max_parallel_tasks || 5}
              onChange={(e) => update({ max_parallel_tasks: parseInt(e.target.value) || 5 })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Available Agents (leave empty for all)</span>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {graphs.map((g) => (
                <label key={g.id} className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer hover:text-white">
                  <input
                    type="checkbox"
                    checked={(config.available_subgraph_ids || []).includes(g.id)}
                    onChange={(e) => {
                      const current = config.available_subgraph_ids || [];
                      const updated = e.target.checked
                        ? [...current, g.id]
                        : current.filter((id: string) => id !== g.id);
                      update({ available_subgraph_ids: updated });
                    }}
                    className="accent-violet-500"
                  />
                  {g.name}
                </label>
              ))}
            </div>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Synthesis Prompt</span>
            <textarea
              value={config.synthesis_prompt || 'Synthesize the following results into a coherent response:'}
              onChange={(e) => update({ synthesis_prompt: e.target.value })}
              rows={2}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white resize-y"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Max Tokens</span>
            <input
              type="number"
              value={config.max_tokens || 4096}
              onChange={(e) => update({ max_tokens: parseInt(e.target.value) || 4096 })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            />
          </label>
        </>
      )}

      {node.type === 'subgraph' && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-400">Subgraph</span>
            <select
              value={config.subgraph_id || ''}
              onChange={(e) => update({ subgraph_id: e.target.value })}
              className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white"
            >
              <option value="">Select a graph...</option>
              {graphs.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          {config.subgraph_id && (
            <div className="text-xs text-slate-500">
              Double-click the node to navigate into the subgraph
            </div>
          )}
        </>
      )}
    </div>
  );
}
