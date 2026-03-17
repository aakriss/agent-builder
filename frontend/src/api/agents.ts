import { api } from './client';

export interface AgentSummary {
  id: string;
  name: string;
  description: string | null;
  node_count: number;
  edge_count: number;
  capabilities: string[];
  last_execution: {
    status: string;
    started_at: string;
    completed_at: string | null;
  } | null;
  created_at: string;
  updated_at: string;
}

export const agentsApi = {
  list: () => api.get<AgentSummary[]>('/agents/'),
};
