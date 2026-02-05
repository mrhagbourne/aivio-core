import axios, { AxiosInstance, AxiosError } from 'axios';
import type { Auth } from 'firebase/auth';
import { SituationsResource } from './resources/situations';
import { ObservationsResource } from './resources/observations';
import { DecisionsResource } from './resources/decisions';
import { AgentRunsResource } from './resources/agentRuns';
import { UsersResource } from './resources/users';

export interface AivioClientConfig {
  baseURL: string;
  auth: Auth;
  timeout?: number;
}

/**
 * Main Aivio SDK client
 * 
 * @example
 * ```typescript
 * import { AivioClient } from '@aivio/sdk';
 * import { getAuth } from 'firebase/auth';
 * 
 * const auth = getAuth();
 * const client = new AivioClient({
 *   baseURL: 'https://api.aivio.com',
 *   auth
 * });
 * 
 * // Create a situation
 * const situation = await client.situations.create({
 *   title: 'New cargo shipment',
 *   description: 'Ship 1000 containers from Shanghai to LA'
 * });
 * 
 * // Add observations
 * await client.observations.create({
 *   situationId: situation.id,
 *   type: 'weather',
 *   content: 'Storm forecast in Pacific'
 * });
 * ```
 */
export class AivioClient {
  private http: AxiosInstance;
  private auth: Auth;

  // Resource accessors
  public readonly situations: SituationsResource;
  public readonly observations: ObservationsResource;
  public readonly decisions: DecisionsResource;
  public readonly agentRuns: AgentRunsResource;
  public readonly users: UsersResource;

  constructor(config: AivioClientConfig) {
    this.auth = config.auth;

    // Create axios instance
    this.http = axios.create({
      baseURL: config.baseURL,
      timeout: config.timeout || 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor - inject Firebase ID token
    this.http.interceptors.request.use(
      async (requestConfig) => {
        const user = this.auth.currentUser;
        if (user) {
          try {
            const token = await user.getIdToken();
            requestConfig.headers.Authorization = `Bearer ${token}`;
          } catch (error) {
            console.error('Failed to get Firebase ID token:', error);
            throw error;
          }
        }
        return requestConfig;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor - handle errors
    this.http.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        if (error.response) {
          // Server responded with error status
          const status = error.response.status;
          const data = error.response.data as any;

          if (status === 401) {
            console.error('Authentication failed. Please sign in again.');
          } else if (status === 403) {
            console.error('Access denied:', data?.error || 'Insufficient permissions');
          } else if (status === 404) {
            console.error('Resource not found:', error.config?.url);
          }
        } else if (error.request) {
          // Request made but no response
          console.error('Network error: No response from server');
        } else {
          // Error setting up request
          console.error('Request error:', error.message);
        }
        return Promise.reject(error);
      }
    );

    // Initialize resource clients
    this.situations = new SituationsResource(this.http);
    this.observations = new ObservationsResource(this.http);
    this.decisions = new DecisionsResource(this.http);
    this.agentRuns = new AgentRunsResource(this.http);
    this.users = new UsersResource(this.http);
  }

  /**
   * Get the current Firebase user
   */
  getCurrentUser() {
    return this.auth.currentUser;
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return this.auth.currentUser !== null;
  }
}
