import { api } from './client';
import type { Graph, GraphDefinition, ExecutionRun } from '../types/graph';

export interface GraphVersion {
  id: string;
  graph_id: string;
  version_number: number;
  definition: Record<string, unknown>;
  created_at: string;
}

export const graphsApi = {
  list: () => api.get<Graph[]>('/graphs/'),
  get: (id: string) => api.get<Graph>(`/graphs/${id}`),
  create: (name: string, description?: string) =>
    api.post<Graph>('/graphs/', { name, description }),
  update: (id: string, data: { name?: string; description?: string; definition?: GraphDefinition }) =>
    api.put<Graph>(`/graphs/${id}`, data),
  delete: (id: string) => api.delete(`/graphs/${id}`),
  execute: (id: string, input_data: Record<string, unknown> = {}) =>
    api.post<ExecutionRun>(`/execute/${id}`, { input_data }),
  getExecutionHistory: (graphId: string) =>
    api.get<ExecutionRun[]>(`/execute/history/${graphId}`),
  getVersions: (graphId: string) =>
    api.get<GraphVersion[]>(`/graphs/${graphId}/versions`),
  restoreVersion: (graphId: string, versionNumber: number) =>
    api.post<Graph>(`/graphs/${graphId}/restore/${versionNumber}`, {}),
  exportGraph: (graphId: string) =>
    api.get<{ name: string; description: string | null; definition: Record<string, unknown> }>(`/graphs/${graphId}/export`),
  importGraph: (data: { name: string; description?: string; definition: Record<string, unknown> }) =>
    api.post<Graph>('/graphs/import', data),
};
