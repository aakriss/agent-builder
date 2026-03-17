export interface NodeConfig {
  model?: string;
  system_prompt?: string;
  user_prompt_template?: string;
  temperature?: number;
  max_tokens?: number;
  variable_name?: string;
  description?: string;
  code?: string;
  timeout_seconds?: number;
  condition_type?: 'contains' | 'regex' | 'python_expression' | 'llm_judge';
  condition_value?: string;
  loop_type?: 'for_each' | 'while' | 'map';
  max_iterations?: number;
  items_expression?: string;
  condition_expression?: string;
  prompt_message?: string;
  subgraph_id?: string;
  input_mapping?: Record<string, string>;
  tool_name?: string;
  tool_params?: Record<string, unknown>;
  // Knowledge retrieval
  query_template?: string;
  top_k?: number;
  collection_name?: string;
  provider?: string;
  // Note
  text?: string;
  note_color?: string;
  // Orchestrator
  task_prompt_template?: string;
  decomposition_model?: string;
  synthesis_model?: string;
  max_parallel_tasks?: number;
  available_subgraph_ids?: string[];
  synthesis_prompt?: string;
}

export interface GraphNode {
  id: string;
  type: string;
  label: string;
  position_x: number;
  position_y: number;
  config: NodeConfig;
}

export interface GraphEdge {
  id: string;
  source: string;
  source_handle: string;
  target: string;
  target_handle: string;
  label?: string;
}

export interface GraphDefinition {
  nodes: GraphNode[];
  edges: GraphEdge[];
  variables: Record<string, unknown>;
}

export interface Graph {
  id: string;
  name: string;
  description: string | null;
  definition: GraphDefinition;
  created_at: string;
  updated_at: string;
}

export interface ExecutionRun {
  id: string;
  graph_id: string;
  parent_run_id: string | null;
  status: string;
  input_data: Record<string, unknown>;
  output_data: Record<string, unknown> | null;
  started_at: string;
  completed_at: string | null;
  error: string | null;
}

export type AgentNodeType =
  | 'llm_query'
  | 'input'
  | 'output'
  | 'tool_function'
  | 'conditional'
  | 'loop'
  | 'human_input'
  | 'subgraph'
  | 'knowledge_retrieval'
  | 'note'
  | 'orchestrator';

export const NODE_TYPE_INFO: Record<AgentNodeType, { displayName: string; shape: 'circle' | 'box' | 'diamond'; color: string }> = {
  llm_query: { displayName: 'LLM Query', shape: 'circle', color: '#8b5cf6' },
  input: { displayName: 'Input', shape: 'box', color: '#22c55e' },
  output: { displayName: 'Output', shape: 'box', color: '#3b82f6' },
  tool_function: { displayName: 'Tool', shape: 'box', color: '#f97316' },
  conditional: { displayName: 'Conditional', shape: 'diamond', color: '#d97706' },
  loop: { displayName: 'Loop', shape: 'box', color: '#06b6d4' },
  human_input: { displayName: 'Human Input', shape: 'box', color: '#ec4899' },
  subgraph: { displayName: 'Subgraph', shape: 'box', color: '#8b5cf6' },
  knowledge_retrieval: { displayName: 'Knowledge Retrieval', shape: 'box', color: '#14b8a6' },
  note: { displayName: 'Note', shape: 'box', color: '#64748b' },
  orchestrator: { displayName: 'Orchestrator', shape: 'box', color: '#e11d48' },
};
