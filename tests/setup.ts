// Jest setup file for global test configuration

// Increase timeout for integration tests
jest.setTimeout(10000);

// Mock environment variables
process.env['NODE_ENV'] = 'test';
process.env['PORT'] = '3001';
process.env['LOG_LEVEL'] = 'error';
process.env['FIREBASE_PROJECT_ID'] = 'test-project';
process.env['GOOGLE_APPLICATION_CREDENTIALS'] = './test-credentials.json';

// Add any global test utilities or mocks here
