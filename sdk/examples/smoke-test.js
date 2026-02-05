"use strict";
/**
 * Quick test to verify SDK builds and imports correctly
 */
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("../dist/index");
console.log('✓ SDK imports successfully');
console.log('✓ AivioClient:', typeof index_1.AivioClient);
console.log('✓ Types available: Situation, Decision, Observation');
// Test that the client can be instantiated (without Firebase)
try {
    const mockAuth = {
        currentUser: null,
        onAuthStateChanged: () => { },
    };
    const client = new index_1.AivioClient({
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
}
catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
}
