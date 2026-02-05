/**
 * Shared types and interfaces for Aivio SDK
 */

export interface Situation {
  id: string;
  tenantId: string;
  title: string;
  description?: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface CreateSituationDTO {
  title: string;
  description?: string;
  status?: string;
  metadata?: Record<string, any>;
}

export interface UpdateSituationDTO {
  title?: string;
  description?: string;
  status?: string;
  metadata?: Record<string, any>;
}

export interface Observation {
  id: string;
  situationId: string;
  tenantId: string;
  type: string;
  content: string;
  source?: string;
  confidence?: number;
  metadata?: Record<string, any>;
  createdAt: string;
  createdBy: string;
}

export interface CreateObservationDTO {
  situationId: string;
  type: string;
  content: string;
  source?: string;
  confidence?: number;
  metadata?: Record<string, any>;
}

export interface Decision {
  id: string;
  situationId: string;
  tenantId: string;
  title: string;
  description?: string;
  rationale?: string;
  status: 'pending' | 'approved' | 'rejected' | 'implemented';
  priority?: 'low' | 'medium' | 'high' | 'critical';
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  decidedBy?: string;
  decidedAt?: string;
}

export interface CreateDecisionDTO {
  situationId: string;
  title: string;
  description?: string;
  rationale?: string;
  status?: string;
  priority?: string;
  metadata?: Record<string, any>;
}

export interface UpdateDecisionDTO {
  title?: string;
  description?: string;
  rationale?: string;
  status?: string;
  priority?: string;
  metadata?: Record<string, any>;
}

export interface AgentRun {
  id: string;
  situationId: string;
  tenantId: string;
  agentId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  inputJson: Record<string, any>;
  outputJson?: Record<string, any>;
  errorMessage?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  createdBy: string;
}

export interface CreateAgentRunDTO {
  situationId: string;
  agentId: string;
  inputJson: Record<string, any>;
}

export interface UserInfo {
  uid: string;
  email?: string;
  displayName?: string;
  tenantId: string;
  roles: string[];
  disabled: boolean;
  metadata?: Record<string, any>;
  createdAt: string;
  lastSignInTime?: string;
}

export interface CreateUserDTO {
  email: string;
  password: string;
  displayName?: string;
  tenantId: string;
  roles: string[];
  disabled?: boolean;
}

export interface UpdateUserDTO {
  displayName?: string;
  roles?: string[];
  disabled?: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface ListQueryParams {
  limit?: number;
  offset?: number;
}

export interface SituationListParams extends ListQueryParams {
  status?: string;
}

export interface ObservationListParams extends ListQueryParams {
  situationId?: string;
  type?: string;
}

export interface DecisionListParams extends ListQueryParams {
  situationId?: string;
  status?: string;
}

export interface AgentRunListParams extends ListQueryParams {
  situationId?: string;
  agentId?: string;
  status?: string;
}
