import { Firestore, Query, DocumentData } from 'firebase-admin/firestore';

/**
 * Query options for listing operations
 */
export interface QueryOptions {
  limit?: number;
  offset?: number;
  orderBy?: string;
  orderDirection?: 'asc' | 'desc';
  startAfter?: string;
}

/**
 * Query result with pagination info
 */
export interface QueryResult<T> {
  items: T[];
  total?: number;
  hasMore: boolean;
  nextCursor?: string;
}

/**
 * Base Repository Interface
 * Generic CRUD operations with tenant isolation
 */
export interface IRepository<T> {
  /**
   * Create a new entity
   */
  create(tenantId: string, data: Omit<T, 'id'>): Promise<T>;

  /**
   * Find entity by ID within tenant
   */
  findById(tenantId: string, id: string): Promise<T | null>;

  /**
   * Find all entities within tenant with optional filtering
   */
  findAll(tenantId: string, options?: QueryOptions): Promise<QueryResult<T>>;

  /**
   * Update entity by ID within tenant
   */
  update(tenantId: string, id: string, data: Partial<T>): Promise<T>;

  /**
   * Delete entity by ID within tenant
   */
  delete(tenantId: string, id: string): Promise<void>;

  /**
   * Check if entity exists within tenant
   */
  exists(tenantId: string, id: string): Promise<boolean>;
}

/**
 * Base Firestore Repository
 * Provides common implementation for all repositories
 */
export abstract class BaseFirestoreRepository<T extends { id: string; tenantId: string }> {
  constructor(
    protected db: Firestore,
    protected collectionPath: (tenantId: string) => string
  ) {}

  /**
   * Get collection reference for a tenant
   */
  protected getCollection(tenantId: string) {
    return this.db.collection(this.collectionPath(tenantId));
  }

  /**
   * Build query with options
   */
  protected buildQuery(baseQuery: Query<DocumentData>, options?: QueryOptions): Query<DocumentData> {
    let query = baseQuery;

    if (options?.orderBy) {
      query = query.orderBy(options.orderBy, options.orderDirection || 'asc');
    }

    if (options?.startAfter) {
      query = query.startAfter(options.startAfter);
    }

    if (options?.offset) {
      query = query.offset(options.offset);
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    return query;
  }

  /**
   * Convert Firestore document to entity
   */
  protected docToEntity(doc: FirebaseFirestore.DocumentSnapshot): T | null {
    if (!doc.exists) {
      return null;
    }

    return {
      id: doc.id,
      ...doc.data(),
    } as T;
  }

  /**
   * Generic create
   */
  async create(tenantId: string, data: Omit<T, 'id'>): Promise<T> {
    const collection = this.getCollection(tenantId);
    const docRef = collection.doc();

    const entity = {
      ...data,
      id: docRef.id,
      tenantId,
    } as T;

    await docRef.set(entity);
    return entity;
  }

  /**
   * Generic find by ID
   */
  async findById(tenantId: string, id: string): Promise<T | null> {
    const collection = this.getCollection(tenantId);
    const doc = await collection.doc(id).get();
    return this.docToEntity(doc);
  }

  /**
   * Generic find all
   */
  async findAll(tenantId: string, options?: QueryOptions): Promise<QueryResult<T>> {
    const collection = this.getCollection(tenantId);
    const query = this.buildQuery(collection, options);

    const snapshot = await query.get();
    const items = snapshot.docs.map((doc) => this.docToEntity(doc)).filter((item): item is T => item !== null);

    return {
      items,
      hasMore: options?.limit ? items.length === options.limit : false,
      nextCursor: items.length > 0 ? items[items.length - 1]?.id : undefined,
    };
  }

  /**
   * Generic update
   */
  async update(tenantId: string, id: string, data: Partial<T>): Promise<T> {
    const collection = this.getCollection(tenantId);
    const docRef = collection.doc(id);

    const doc = await docRef.get();
    if (!doc.exists) {
      throw new Error(`Document not found: ${id}`);
    }

    // Remove fields that shouldn't be updated
    const { id: _id, tenantId: _tenantId, createdAt: _createdAt, ...updateData } = data as any;

    await docRef.update({
      ...updateData,
      updatedAt: new Date().toISOString(),
    });

    const updated = await docRef.get();
    return this.docToEntity(updated)!;
  }

  /**
   * Generic delete
   */
  async delete(tenantId: string, id: string): Promise<void> {
    const collection = this.getCollection(tenantId);
    await collection.doc(id).delete();
  }

  /**
   * Generic exists check
   */
  async exists(tenantId: string, id: string): Promise<boolean> {
    const collection = this.getCollection(tenantId);
    const doc = await collection.doc(id).get();
    return doc.exists;
  }
}
