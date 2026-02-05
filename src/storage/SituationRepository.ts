import { Firestore } from 'firebase-admin/firestore';
import { Situation, SituationStatus, UpdateSituationDTO } from '../models/Situation';
import { BaseFirestoreRepository, IRepository, QueryResult, QueryOptions } from './BaseRepository';
import { getEventPublisher } from '../events/EventPublisher';
import { getEventPublisher } from '../events/EventPublisher';

/**
 * Situation-specific query options
 */
export interface SituationQueryOptions extends QueryOptions {
  status?: SituationStatus;
  type?: string;
}

/**
 * Situation Repository Interface
 */
export interface ISituationRepository extends IRepository<Situation> {
  findByType(tenantId: string, type: string, options?: QueryOptions): Promise<QueryResult<Situation>>;
  findByStatus(tenantId: string, status: SituationStatus, options?: QueryOptions): Promise<QueryResult<Situation>>;
}

/**
 * Firestore implementation of Situation Repository
 */
export class SituationRepository extends BaseFirestoreRepository<Situation> implements ISituationRepository {
  constructor(db: Firestore) {
    super(db, (tenantId: string) => `tenants/${tenantId}/situations`);
  }

  /**
   * Create a new situation
   */
  override async create(tenantId: string, data: Omit<Situation, 'id'>): Promise<Situation> {
    const now = new Date().toISOString();
    const situationData = {
      ...data,
      status: data.status || SituationStatus.OPEN,
      createdAt: now,
      updatedAt: now,
      metadata: data.metadata || {},
    };

    const situation = await super.create(tenantId, situationData);

    // Publish event
    try {
      const publisher = getEventPublisher();
      const event = publisher.createSituationCreatedEvent(
        tenantId,
        situation.id,
        {
          type: situation.type,
          title: situation.title,
          status: situation.status,
          metadata: situation.metadata,
        }
      );
      await publisher.publish(event);
    } catch (error) {
      // Log error but don't fail the operation
      console.error('Failed to publish situation created event:', error);
    }

    return situation;
  }

  /**
   * Update situation
   */
  async updateSituation(tenantId: string, id: string, data: UpdateSituationDTO): Promise<Situation> {
    return this.update(tenantId, id, data as Partial<Situation>);
  }

  /**
   * Find situations by type
   */
  async findByType(tenantId: string, type: string, options?: QueryOptions): Promise<QueryResult<Situation>> {
    const collection = this.getCollection(tenantId);
    let query = collection.where('type', '==', type);

    query = this.buildQuery(query, options) as any;

    const snapshot = await query.get();
    const items = snapshot.docs.map((doc) => this.docToEntity(doc)).filter((item): item is Situation => item !== null);

    return {
      items,
      hasMore: options?.limit ? items.length === options.limit : false,
      nextCursor: items.length > 0 ? items[items.length - 1]?.id : undefined,
    };
  }

  /**
   * Find situations by status
   */
  async findByStatus(tenantId: string, status: SituationStatus, options?: QueryOptions): Promise<QueryResult<Situation>> {
    const collection = this.getCollection(tenantId);
    let query = collection.where('status', '==', status);

    query = this.buildQuery(query, options) as any;

    const snapshot = await query.get();
    const items = snapshot.docs.map((doc) => this.docToEntity(doc)).filter((item): item is Situation => item !== null);

    return {
      items,
      hasMore: options?.limit ? items.length === options.limit : false,
      nextCursor: items.length > 0 ? items[items.length - 1]?.id : undefined,
    };
  }

  /**
   * Close situation
   */
  async close(tenantId: string, id: string): Promise<Situation> {
    return this.update(tenantId, id, { status: SituationStatus.CLOSED } as Partial<Situation>);
  }

  /**
   * Reopen situation
   */
  async reopen(tenantId: string, id: string): Promise<Situation> {
    return this.update(tenantId, id, { status: SituationStatus.OPEN } as Partial<Situation>);
  }
}
