import { AxiosInstance } from 'axios';
import {
  Observation,
  CreateObservationDTO,
  ObservationListParams,
  PaginatedResponse,
} from '../types';

/**
 * Observations resource - facts and data points about situations
 */
export class ObservationsResource {
  constructor(private http: AxiosInstance) {}

  /**
   * Create a new observation
   */
  async create(data: CreateObservationDTO): Promise<Observation> {
    const response = await this.http.post<Observation>('/core/v1/observations', data);
    return response.data;
  }

  /**
   * Get an observation by ID
   */
  async get(id: string): Promise<Observation> {
    const response = await this.http.get<Observation>(`/core/v1/observations/${id}`);
    return response.data;
  }

  /**
   * List observations with optional filtering
   */
  async list(params?: ObservationListParams): Promise<PaginatedResponse<Observation>> {
    const response = await this.http.get<PaginatedResponse<Observation>>(
      '/core/v1/observations',
      { params }
    );
    return response.data;
  }

  /**
   * Delete an observation
   */
  async delete(id: string): Promise<void> {
    await this.http.delete(`/core/v1/observations/${id}`);
  }
}
