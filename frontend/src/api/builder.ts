import { api } from './client';
import type { GraphDefinition } from '../types/graph';

export interface BuilderMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface GraphOperation {
  tool: string;
  params: Record<string, unknown>;
}

export interface BuilderResponse {
  type: 'plan' | 'operations' | 'message';
  text: string | null;
  operations: GraphOperation[] | null;
}

export const builderApi = {
  chat: (messages: BuilderMessage[], graphState: GraphDefinition | null) =>
    api.post<BuilderResponse>('/builder/chat', {
      messages,
      graph_state: graphState,
    }),
};
