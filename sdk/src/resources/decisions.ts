import { AxiosInstance } from 'axios';
import {
  Decision,
  CreateDecisionDTO,
  UpdateDecisionDTO,
  DecisionListParams,
  PaginatedResponse,
} from '../types';

/**
 * Decisions resource - decisions made about situations
 */
export class DecisionsResource {
  constructor(private http: AxiosInstance) {}

  /**
   * Create a new decision
   */
  async create(data: CreateDecisionDTO): Promise<Decision> {
    const response = await this.http.post<Decision>('/core/v1/decisions', data);
    return response.data;
  }

  /**
   * Get a decision by ID
   */
  async get(id: string): Promise<Decision> {
    const response = await this.http.get<Decision>(`/core/v1/decisions/${id}`);
    return response.data;
  }

  /**
   * List decisions with optional filtering
   */
  async list(params?: DecisionListParams): Promise<PaginatedResponse<Decision>> {
    const response = await this.http.get<PaginatedResponse<Decision>>(
      '/core/v1/decisions',
      { params }
    );
    return response.data;
  }

  /**
   * Update a decision
   */
  async update(id: string, data: UpdateDecisionDTO): Promise<Decision> {
    const response = await this.http.patch<Decision>(
      `/core/v1/decisions/${id}`,
      data
    );
    return response.data;
  }

  /**
   * Delete a decision
   */
  async delete(id: string): Promise<void> {
    await this.http.delete(`/core/v1/decisions/${id}`);
  }
}
