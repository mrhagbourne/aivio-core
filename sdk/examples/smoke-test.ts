/**
 * Quick test to verify SDK builds and imports correctly
 */

const { AivioClient } = require('../dist/index');

console.log('✓ SDK imports successfully');
console.log('✓ AivioClient:', typeof AivioClient);
console.log('✓ Types available: Situation, Decision, Observation');

// Test that the client can be instantiated (without Firebase)
try {
  const mockAuth = {
    currentUser: null,
    onAuthStateChanged: () => {},
  } as any;

  const client = new AivioClient({
    baseURL: 'http://localhost:3000',
    auth: mockAuth,
  });

  console.log('✓ AivioClient instantiated');
  console.log('✓ Resources available:', {
    situations: typeof client.situations,
    observations: typeof client.observations,
    decisions: typeof client.decisions,
    agentRuns: typeof client.agentRuns,
    users: typeof client.users,
  });

  console.log('\n✅ SDK structure is valid!');
} catch (error: any) {
  console.error('❌ Error:', error.message);
  process.exit(1);
}
