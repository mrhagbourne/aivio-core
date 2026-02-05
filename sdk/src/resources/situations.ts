import { AxiosInstance } from 'axios';
import {
  Situation,
  CreateSituationDTO,
  UpdateSituationDTO,
  SituationListParams,
  PaginatedResponse,
} from '../types';

/**
 * Situations resource - represents a scenario requiring decision-making
 */
export class SituationsResource {
  constructor(private http: AxiosInstance) {}

  /**
   * Create a new situation
   */
  async create(data: CreateSituationDTO): Promise<Situation> {
    const response = await this.http.post<Situation>('/core/v1/situations', data);
    return response.data;
  }

  /**
   * Get a situation by ID
   */
  async get(id: string): Promise<Situation> {
    const response = await this.http.get<Situation>(`/core/v1/situations/${id}`);
    return response.data;
  }

  /**
   * List situations with optional filtering
   */
  async list(params?: SituationListParams): Promise<PaginatedResponse<Situation>> {
    const response = await this.http.get<PaginatedResponse<Situation>>(
      '/core/v1/situations',
      { params }
    );
    return response.data;
  }

  /**
   * Update a situation
   */
  async update(id: string, data: UpdateSituationDTO): Promise<Situation> {
    const response = await this.http.patch<Situation>(
      `/core/v1/situations/${id}`,
      data
    );
    return response.data;
  }

  /**
   * Delete a situation
   */
  async delete(id: string): Promise<void> {
    await this.http.delete(`/core/v1/situations/${id}`);
  }
}
