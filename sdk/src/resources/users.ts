import { AxiosInstance } from 'axios';
import { UserInfo, CreateUserDTO, UpdateUserDTO } from '../types';

/**
 * Users resource - Firebase Auth user management (admin only)
 */
export class UsersResource {
  constructor(private http: AxiosInstance) {}

  /**
   * Create a new user (admin only)
   */
  async create(data: CreateUserDTO): Promise<UserInfo> {
    const response = await this.http.post<UserInfo>('/core/v1/users', data);
    return response.data;
  }

  /**
   * Get a user by UID (admin only)
   */
  async get(uid: string): Promise<UserInfo> {
    const response = await this.http.get<UserInfo>(`/core/v1/users/${uid}`);
    return response.data;
  }

  /**
   * Update a user (admin only)
   */
  async update(uid: string, data: UpdateUserDTO): Promise<UserInfo> {
    const response = await this.http.patch<UserInfo>(`/core/v1/users/${uid}`, data);
    return response.data;
  }

  /**
   * Delete a user (admin only)
   */
  async delete(uid: string): Promise<void> {
    await this.http.delete(`/core/v1/users/${uid}`);
  }

  /**
   * Get current user info
   */
  async getCurrentUser(): Promise<UserInfo> {
    const response = await this.http.get<UserInfo>('/core/v1/user');
    return response.data;
  }
}
