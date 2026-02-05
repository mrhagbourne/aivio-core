import * as admin from 'firebase-admin';
import { logger } from '../utils/logger';

let db: admin.firestore.Firestore | null = null;

/**
 * Initialize Firebase Admin SDK
 */
export function initializeFirebase(): admin.firestore.Firestore {
  if (db) {
    return db;
  }

  try {
    // Skip initialization in test environment unless explicitly needed
    if (process.env['NODE_ENV'] === 'test' && !process.env['FIREBASE_TEST_INIT']) {
      logger.info('Skipping Firebase initialization in test environment');
      // Return a mock Firestore instance for tests
      return {} as admin.firestore.Firestore;
    }

    // Check if already initialized
    if (admin.apps.length === 0) {
      // Initialize with credentials from environment
      const projectId = process.env['FIREBASE_PROJECT_ID'];
      const credentialsPath = process.env['GOOGLE_APPLICATION_CREDENTIALS'];

      if (!projectId) {
        throw new Error('FIREBASE_PROJECT_ID environment variable is required');
      }

      // For local development or when credentials path is provided
      if (credentialsPath) {
        admin.initializeApp({
          credential: admin.credential.cert(credentialsPath),
          projectId,
        });
        logger.info('Firebase initialized with service account credentials');
      } else {
        // For Cloud Run/Functions - use Application Default Credentials
        admin.initializeApp({
          projectId,
        });
        logger.info('Firebase initialized with Application Default Credentials');
      }
    }

    db = admin.firestore();

    // Configure Firestore settings
    db.settings({
      ignoreUndefinedProperties: true,
    });

    logger.info('Firestore database connection established');
    return db;
  } catch (error) {
    logger.error('Failed to initialize Firebase', { error });
    throw error;
  }
}

/**
 * Get Firestore instance
 * Initializes if not already initialized
 */
export function getFirestore(): admin.firestore.Firestore {
  if (!db) {
    return initializeFirebase();
  }
  return db;
}

/**
 * Get Firebase Admin instance
 */
export function getFirebaseAdmin(): typeof admin {
  return admin;
}

/**
 * Close Firestore connection (for testing)
 */
export async function closeFirestore(): Promise<void> {
  if (db) {
    // Firestore doesn't need explicit closing in most cases
    // but we can delete the app for testing
    await admin.app().delete();
    db = null;
    logger.info('Firestore connection closed');
  }
}
