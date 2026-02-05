import { AxiosInstance } from 'axios';
import {
  AgentRun,
  CreateAgentRunDTO,
  AgentRunListParams,
  PaginatedResponse,
} from '../types';

/**
 * Agent Runs resource - execution records of AI agents
 */
export class AgentRunsResource {
  constructor(private http: AxiosInstance) {}

  /**
   * Create a new agent run (start agent execution)
   */
  async create(data: CreateAgentRunDTO): Promise<AgentRun> {
    const response = await this.http.post<AgentRun>('/core/v1/agent-runs', data);
    return response.data;
  }

  /**
   * Get an agent run by ID
   */
  async get(id: string): Promise<AgentRun> {
    const response = await this.http.get<AgentRun>(`/core/v1/agent-runs/${id}`);
    return response.data;
  }

  /**
   * List agent runs with optional filtering
   */
  async list(params?: AgentRunListParams): Promise<PaginatedResponse<AgentRun>> {
    const response = await this.http.get<PaginatedResponse<AgentRun>>(
      '/core/v1/agent-runs',
      { params }
    );
    return response.data;
  }

  /**
   * Update agent run status (typically used by agent execution framework)
   */
  async updateStatus(
    id: string,
    status: 'running' | 'completed' | 'failed',
    data?: {
      outputJson?: Record<string, any>;
      errorMessage?: string;
    }
  ): Promise<AgentRun> {
    const response = await this.http.patch<AgentRun>(
      `/core/v1/agent-runs/${id}`,
      { status, ...data }
    );
    return response.data;
  }
}
