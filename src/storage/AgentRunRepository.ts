import { Firestore } from 'firebase-admin/firestore';
import { AgentRun, AgentRunStatus, CreateAgentRunDTO, UpdateAgentRunDTO } from '../models/AgentRun';
import { BaseFirestoreRepository, IRepository, QueryResult, QueryOptions } from './BaseRepository';
import { getEventPublisher } from '../events/EventPublisher';

/**
 * AgentRun-specific query options
 */
export interface AgentRunQueryOptions extends QueryOptions {
  agentName?: string;
  status?: AgentRunStatus;
  since?: string; // ISO-8601 timestamp
  until?: string; // ISO-8601 timestamp
}

/**
 * AgentRun Repository Interface
 */
export interface IAgentRunRepository extends IRepository<AgentRun> {
  findByAgent(tenantId: string, agentName: string, options?: QueryOptions): Promise<QueryResult<AgentRun>>;
  findByStatus(tenantId: string, status: AgentRunStatus, options?: QueryOptions): Promise<QueryResult<AgentRun>>;
  findByInputRef(tenantId: string, inputRef: string, options?: QueryOptions): Promise<QueryResult<AgentRun>>;
  updateStatus(tenantId: string, id: string, status: AgentRunStatus, completedAt?: string): Promise<AgentRun>;
}

/**
 * Firestore implementation of AgentRun Repository
 */
export class AgentRunRepository extends BaseFirestoreRepository<AgentRun> implements IAgentRunRepository {
  constructor(db: Firestore) {
    super(db, (tenantId: string) => `tenants/${tenantId}/agentRuns`);
  }

  /**
   * Create a new agent run
   */
  override async create(tenantId: string, data: Omit<AgentRun, 'id'>): Promise<AgentRun> {
    const now = new Date().toISOString();
    
    const agentRunData = {
      ...data,
      startedAt: now,
      completedAt: null,
      status: AgentRunStatus.PENDING,
      inputJson: data.inputJson || {},
      outputJson: data.outputJson || {},
      errors: data.errors || [],
      trace: data.trace || {},
    };

    const agentRun = await super.create(tenantId, agentRunData);

    // Publish event
    try {
      const publisher = getEventPublisher();
      const event = publisher.createAgentRunStartedEvent(
        tenantId,
        agentRun.id,
        agentRun.situationId,
        {
          agentType: agentRun.agentName,
          input: agentRun.inputJson,
        }
      );
      await publisher.publish(event);
    } catch (error) {
      console.error('Failed to publish agent run started event:', error);
    }

    return agentRun;
  }

  /**
   * Create agent run from DTO
   */
  async createFromDTO(dto: CreateAgentRunDTO): Promise<AgentRun> {
    const data: Omit<AgentRun, 'id'> = {
      tenantId: dto.tenantId,
      situationId: dto.situationId,
      agentName: dto.agentName,
      inputRefs: dto.inputRefs,
      inputJson: dto.inputJson || {},
      startedAt: '', // Will be set in create
      completedAt: null,
      status: AgentRunStatus.PENDING,
      outputJson: {},
      errors: [],
      trace: dto.trace || {},
    };

    return this.create(dto.tenantId, data);
  }

  /**
   * Update agent run
   */
  async updateAgentRun(tenantId: string, id: string, data: UpdateAgentRunDTO): Promise<AgentRun> {
    return this.update(tenantId, id, data as Partial<AgentRun>);
  }

  /**
   * Update agent run status
   */
  async updateStatus(
    tenantId: string,
    id: string,
    status: AgentRunStatus,
    completedAt?: string
  ): Promise<AgentRun> {
    const updateData: Partial<AgentRun> = {
      status,
    };

    if (completedAt || status !== AgentRunStatus.PENDING && status !== AgentRunStatus.RUNNING) {
      updateData.completedAt = completedAt || new Date().toISOString();
    }

    return this.update(tenantId, id, updateData);
  }

  /**
   * Mark agent run as running
   */
  async markRunning(tenantId: string, id: string): Promise<AgentRun> {
    return this.updateStatus(tenantId, id, AgentRunStatus.RUNNING);
  }

  /**
   * Mark agent run as success
   */
  async markSuccess(tenantId: string, id: string, outputJson: Record<string, unknown>): Promise<AgentRun> {
    const agentRun = await this.update(tenantId, id, {
      status: AgentRunStatus.SUCCESS,
      outputJson,
      completedAt: new Date().toISOString(),
    } as Partial<AgentRun>);

    // Publish event
    try {
      const publisher = getEventPublisher();
      const duration = agentRun.completedAt && agentRun.startedAt
        ? new Date(agentRun.completedAt).getTime() - new Date(agentRun.startedAt).getTime()
        : undefined;
      const event = publisher.createAgentRunCompletedEvent(
        tenantId,
        agentRun.id,
        agentRun.situationId,
        {
          agentType: agentRun.agentName,
          output: agentRun.outputJson,
          duration,
        }
      );
      await publisher.publish(event);
    } catch (error) {
      console.error('Failed to publish agent run completed event:', error);
    }

    return agentRun;
  }

  /**
   * Mark agent run as failed
   */
  async markFailed(tenantId: string, id: string, errors: string[]): Promise<AgentRun> {
    const agentRun = await this.update(tenantId, id, {
      status: AgentRunStatus.FAILED,
      completedAt: new Date().toISOString(),
      errors,
    } as Partial<AgentRun>);

    // Publish event
    try {
      const publisher = getEventPublisher();
      const duration = agentRun.completedAt && agentRun.startedAt
        ? new Date(agentRun.completedAt).getTime() - new Date(agentRun.startedAt).getTime()
        : undefined;
      const event = publisher.createAgentRunFailedEvent(
        tenantId,
        agentRun.id,
        agentRun.situationId,
        {
          agentType: agentRun.agentName,
          error: errors.join('; '),
          duration,
        }
      );
      await publisher.publish(event);
    } catch (error) {
      console.error('Failed to publish agent run failed event:', error);
    }

    return agentRun;
  }

  /**
   * Find agent runs by agent name
   */
  async findByAgent(
    tenantId: string,
    agentName: string,
    options?: QueryOptions
  ): Promise<QueryResult<AgentRun>> {
    const collection = this.getCollection(tenantId);
    let query = collection.where('agentName', '==', agentName);

    // Default ordering by startedAt descending
    if (!options?.orderBy) {
      query = query.orderBy('startedAt', 'desc');
    }

    query = this.buildQuery(query, options) as any;

    const snapshot = await query.get();
    const items = snapshot.docs
      .map((doc) => this.docToEntity(doc))
      .filter((item): item is AgentRun => item !== null);

    return {
      items,
      hasMore: options?.limit ? items.length === options.limit : false,
      nextCursor: items.length > 0 ? items[items.length - 1]?.id : undefined,
    };
  }

  /**
   * Find agent runs by status
   */
  async findByStatus(
    tenantId: string,
    status: AgentRunStatus,
    options?: QueryOptions
  ): Promise<QueryResult<AgentRun>> {
    const collection = this.getCollection(tenantId);
    let query = collection.where('status', '==', status);

    // Default ordering by startedAt descending
    if (!options?.orderBy) {
      query = query.orderBy('startedAt', 'desc');
    }

    query = this.buildQuery(query, options) as any;

    const snapshot = await query.get();
    const items = snapshot.docs
      .map((doc) => this.docToEntity(doc))
      .filter((item): item is AgentRun => item !== null);

    return {
      items,
      hasMore: options?.limit ? items.length === options.limit : false,
      nextCursor: items.length > 0 ? items[items.length - 1]?.id : undefined,
    };
  }

  /**
   * Find agent runs by input reference
   * (e.g., find all agent runs that processed a specific observation)
   */
  async findByInputRef(
    tenantId: string,
    inputRef: string,
    options?: QueryOptions
  ): Promise<QueryResult<AgentRun>> {
    const collection = this.getCollection(tenantId);
    let query = collection.where('inputRefs', 'array-contains', inputRef);

    // Default ordering by startedAt descending
    if (!options?.orderBy) {
      query = query.orderBy('startedAt', 'desc');
    }

    query = this.buildQuery(query, options) as any;

    const snapshot = await query.get();
    const items = snapshot.docs
      .map((doc) => this.docToEntity(doc))
      .filter((item): item is AgentRun => item !== null);

    return {
      items,
      hasMore: options?.limit ? items.length === options.limit : false,
      nextCursor: items.length > 0 ? items[items.length - 1]?.id : undefined,
    };
  }
}
