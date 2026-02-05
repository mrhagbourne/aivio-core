import { Firestore } from 'firebase-admin/firestore';
import { Observation, ObservationSourceType, CreateObservationDTO } from '../models/Observation';
import { BaseFirestoreRepository, IRepository, QueryResult, QueryOptions } from './BaseRepository';
import { getEventPublisher } from '../events/EventPublisher';
import crypto from 'crypto';

/**
 * Observation-specific query options
 */
export interface ObservationQueryOptions extends QueryOptions {
  sourceType?: ObservationSourceType;
  since?: string; // ISO-8601 timestamp
  until?: string; // ISO-8601 timestamp
}

/**
 * Observation Repository Interface
 */
export interface IObservationRepository extends IRepository<Observation> {
  findBySituation(tenantId: string, situationId: string, options?: ObservationQueryOptions): Promise<QueryResult<Observation>>;
  findByHash(tenantId: string, hash: string): Promise<Observation | null>;
  findBySourceType(tenantId: string, sourceType: ObservationSourceType, options?: QueryOptions): Promise<QueryResult<Observation>>;
}

/**
 * Firestore implementation of Observation Repository
 */
export class ObservationRepository extends BaseFirestoreRepository<Observation> implements IObservationRepository {
  constructor(db: Firestore) {
    super(db, (tenantId: string) => `tenants/${tenantId}/observations`);
  }

  /**
   * Generate hash for observation content (for deduplication)
   */
  private generateHash(rawText: string, sourceRef: string): string {
    return crypto
      .createHash('sha256')
      .update(`${sourceRef}:${rawText}`)
      .digest('hex')
      .substring(0, 32);
  }

  /**
   * Create a new observation
   */
  override async create(tenantId: string, data: Omit<Observation, 'id'>): Promise<Observation> {
    const now = new Date().toISOString();
    
    const observationData = {
      ...data,
      timestamp: data.timestamp || now,
      hash: this.generateHash(data.rawText, data.sourceRef),
      rawPayload: data.rawPayload || {},
      attachments: data.attachments || [],
      createdAt: now,
    };

    const observation = await super.create(tenantId, observationData);

    // Publish event
    try {
      const publisher = getEventPublisher();
      const event = publisher.createObservationCreatedEvent(
        tenantId,
        observation.id,
        observation.situationId,
        {
          type: observation.sourceType,
          content: { rawText: observation.rawText, rawPayload: observation.rawPayload },
          source: observation.sourceRef,
        }
      );
      await publisher.publish(event);
    } catch (error) {
      console.error('Failed to publish observation created event:', error);
    }

    return observation;
  }

  /**
   * Create observation from DTO
   */
  async createFromDTO(dto: CreateObservationDTO): Promise<Observation> {
    const data: Omit<Observation, 'id'> = {
      tenantId: dto.tenantId,
      situationId: dto.situationId,
      sourceType: dto.sourceType,
      sourceRef: dto.sourceRef,
      timestamp: dto.timestamp || new Date().toISOString(),
      rawText: dto.rawText,
      rawPayload: dto.rawPayload || {},
      attachments: dto.attachments || [],
      hash: '', // Will be generated in create
      createdAt: '', // Will be set in create
    };

    return this.create(dto.tenantId, data);
  }

  /**
   * Find observations by situation
   */
  async findBySituation(
    tenantId: string,
    situationId: string,
    options?: ObservationQueryOptions
  ): Promise<QueryResult<Observation>> {
    const collection = this.getCollection(tenantId);
    let query = collection.where('situationId', '==', situationId);

    // Filter by date range
    if (options?.since) {
      query = query.where('timestamp', '>=', options.since);
    }
    if (options?.until) {
      query = query.where('timestamp', '<=', options.until);
    }

    // Filter by source type
    if (options?.sourceType) {
      query = query.where('sourceType', '==', options.sourceType);
    }

    // Default ordering by timestamp descending
    if (!options?.orderBy) {
      query = query.orderBy('timestamp', 'desc');
    }

    query = this.buildQuery(query, options) as any;

    const snapshot = await query.get();
    const items = snapshot.docs
      .map((doc) => this.docToEntity(doc))
      .filter((item): item is Observation => item !== null);

    return {
      items,
      hasMore: options?.limit ? items.length === options.limit : false,
      nextCursor: items.length > 0 ? items[items.length - 1]?.id : undefined,
    };
  }

  /**
   * Find observation by hash (for deduplication)
   */
  async findByHash(tenantId: string, hash: string): Promise<Observation | null> {
    const collection = this.getCollection(tenantId);
    const snapshot = await collection.where('hash', '==', hash).limit(1).get();

    if (snapshot.empty) {
      return null;
    }

    return this.docToEntity(snapshot.docs[0]!);
  }

  /**
   * Find observations by source type
   */
  async findBySourceType(
    tenantId: string,
    sourceType: ObservationSourceType,
    options?: QueryOptions
  ): Promise<QueryResult<Observation>> {
    const collection = this.getCollection(tenantId);
    let query = collection.where('sourceType', '==', sourceType);

    query = this.buildQuery(query, options) as any;

    const snapshot = await query.get();
    const items = snapshot.docs
      .map((doc) => this.docToEntity(doc))
      .filter((item): item is Observation => item !== null);

    return {
      items,
      hasMore: options?.limit ? items.length === options.limit : false,
      nextCursor: items.length > 0 ? items[items.length - 1]?.id : undefined,
    };
  }
}
