import { Firestore } from 'firebase-admin/firestore';
import { Decision, CreateDecisionDTO } from '../models/Decision';
import { BaseFirestoreRepository, IRepository, QueryResult, QueryOptions } from './BaseRepository';
import { getEventPublisher } from '../events/EventPublisher';

/**
 * Decision-specific query options
 */
export interface DecisionQueryOptions extends QueryOptions {
  actorUserId?: string;
  contextType?: string;
  action?: string;
  since?: string; // ISO-8601 timestamp
  until?: string; // ISO-8601 timestamp
}

/**
 * Decision Repository Interface
 */
export interface IDecisionRepository extends IRepository<Decision> {
  findBySituation(tenantId: string, situationId: string, options?: DecisionQueryOptions): Promise<QueryResult<Decision>>;
  findByActor(tenantId: string, actorUserId: string, options?: QueryOptions): Promise<QueryResult<Decision>>;
  findByContext(tenantId: string, contextType: string, contextRef: string): Promise<QueryResult<Decision>>;
}

/**
 * Firestore implementation of Decision Repository
 */
export class DecisionRepository extends BaseFirestoreRepository<Decision> implements IDecisionRepository {
  constructor(db: Firestore) {
    super(db, (tenantId: string) => `tenants/${tenantId}/decisions`);
  }

  /**
   * Create a new decision
   */
  override async create(tenantId: string, data: Omit<Decision, 'id'>): Promise<Decision> {
    const decisionData = {
      ...data,
      timestamp: data.timestamp || new Date().toISOString(),
      reasons: data.reasons || [],
      note: data.note || '',
    };

    const decision = await super.create(tenantId, decisionData);

    // Publish event
    try {
      const publisher = getEventPublisher();
      const event = publisher.createDecisionCreatedEvent(
        tenantId,
        decision.id,
        decision.situationId,
        {
          type: decision.action,
          outcome: { action: decision.action, contextType: decision.contextType, contextRef: decision.contextRef },
          reasoning: decision.note,
          madeBy: decision.actorUserId,
        }
      );
      await publisher.publish(event);
    } catch (error) {
      console.error('Failed to publish decision created event:', error);
    }

    return decision;
  }

  /**
   * Create decision from DTO
   */
  async createFromDTO(dto: CreateDecisionDTO): Promise<Decision> {
    const data: Omit<Decision, 'id'> = {
      tenantId: dto.tenantId,
      situationId: dto.situationId,
      actorUserId: dto.actorUserId,
      contextType: dto.contextType,
      contextRef: dto.contextRef,
      action: dto.action,
      reasons: dto.reasons || [],
      note: dto.note || '',
      timestamp: dto.timestamp || new Date().toISOString(),
    };

    return this.create(dto.tenantId, data);
  }

  /**
   * Find decisions by situation
   */
  async findBySituation(
    tenantId: string,
    situationId: string,
    options?: DecisionQueryOptions
  ): Promise<QueryResult<Decision>> {
    const collection = this.getCollection(tenantId);
    let query = collection.where('situationId', '==', situationId);

    // Filter by actor
    if (options?.actorUserId) {
      query = query.where('actorUserId', '==', options.actorUserId);
    }

    // Filter by context type
    if (options?.contextType) {
      query = query.where('contextType', '==', options.contextType);
    }

    // Filter by action
    if (options?.action) {
      query = query.where('action', '==', options.action);
    }

    // Filter by date range
    if (options?.since) {
      query = query.where('timestamp', '>=', options.since);
    }
    if (options?.until) {
      query = query.where('timestamp', '<=', options.until);
    }

    // Default ordering by timestamp descending
    if (!options?.orderBy) {
      query = query.orderBy('timestamp', 'desc');
    }

    query = this.buildQuery(query, options) as any;

    const snapshot = await query.get();
    const items = snapshot.docs
      .map((doc) => this.docToEntity(doc))
      .filter((item): item is Decision => item !== null);

    return {
      items,
      hasMore: options?.limit ? items.length === options.limit : false,
      nextCursor: items.length > 0 ? items[items.length - 1]?.id : undefined,
    };
  }

  /**
   * Find decisions by actor
   */
  async findByActor(
    tenantId: string,
    actorUserId: string,
    options?: QueryOptions
  ): Promise<QueryResult<Decision>> {
    const collection = this.getCollection(tenantId);
    let query = collection.where('actorUserId', '==', actorUserId);

    // Default ordering by timestamp descending
    if (!options?.orderBy) {
      query = query.orderBy('timestamp', 'desc');
    }

    query = this.buildQuery(query, options) as any;

    const snapshot = await query.get();
    const items = snapshot.docs
      .map((doc) => this.docToEntity(doc))
      .filter((item): item is Decision => item !== null);

    return {
      items,
      hasMore: options?.limit ? items.length === options.limit : false,
      nextCursor: items.length > 0 ? items[items.length - 1]?.id : undefined,
    };
  }

  /**
   * Find decisions by context (e.g., all decisions about a specific match)
   */
  async findByContext(
    tenantId: string,
    contextType: string,
    contextRef: string
  ): Promise<QueryResult<Decision>> {
    const collection = this.getCollection(tenantId);
    const query = collection
      .where('contextType', '==', contextType)
      .where('contextRef', '==', contextRef)
      .orderBy('timestamp', 'desc');

    const snapshot = await query.get();
    const items = snapshot.docs
      .map((doc) => this.docToEntity(doc))
      .filter((item): item is Decision => item !== null);

    return {
      items,
      hasMore: false,
      nextCursor: items.length > 0 ? items[items.length - 1]?.id : undefined,
    };
  }
}
