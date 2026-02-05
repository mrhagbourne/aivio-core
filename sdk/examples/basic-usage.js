"use strict";
/**
 * Example usage of Aivio SDK
 *
 * This demonstrates how to use the SDK in a Node.js environment.
 * For React/browser usage, see the README.md examples.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("../dist/index");
const app_1 = require("firebase/app");
const auth_1 = require("firebase/auth");
// Firebase config (replace with your actual config)
const firebaseConfig = {
    apiKey: process.env.FIREBASE_API_KEY || 'your-api-key',
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || 'aivio-core.firebaseapp.com',
    projectId: process.env.FIREBASE_PROJECT_ID || 'aivio-core',
};
async function main() {
    try {
        console.log('🚀 Initializing Aivio SDK Example\n');
        // 1. Initialize Firebase
        console.log('1. Initializing Firebase...');
        const app = (0, app_1.initializeApp)(firebaseConfig);
        const auth = (0, auth_1.getAuth)(app);
        // 2. Sign in (you'll need a test user created via Core API)
        console.log('2. Signing in...');
        const email = process.env.TEST_USER_EMAIL || 'test@example.com';
        const password = process.env.TEST_USER_PASSWORD || 'testpassword123';
        try {
            await (0, auth_1.signInWithEmailAndPassword)(auth, email, password);
            console.log(`✓ Signed in as ${email}\n`);
        }
        catch (error) {
            console.error(`✗ Sign in failed: ${error.message}`);
            console.log('\nTo test the SDK, you need to:');
            console.log('1. Start the Core API (npm run dev)');
            console.log('2. Create a test user via POST /core/v1/users');
            console.log('3. Set TEST_USER_EMAIL and TEST_USER_PASSWORD env vars\n');
            return;
        }
        // 3. Initialize Aivio Client
        console.log('3. Initializing Aivio Client...');
        const apiUrl = process.env.AIVIO_API_URL || 'http://localhost:3000';
        const client = new index_1.AivioClient({
            baseURL: apiUrl,
            auth,
        });
        console.log(`✓ Connected to ${apiUrl}\n`);
        // 4. Get current user info
        console.log('4. Getting current user info...');
        const currentUser = await client.users.getCurrentUser();
        console.log(`✓ User: ${currentUser.email}`);
        console.log(`  - Tenant: ${currentUser.tenantId}`);
        console.log(`  - Roles: ${currentUser.roles.join(', ')}\n`);
        // 5. Create a situation
        console.log('5. Creating a situation...');
        const situation = await client.situations.create({
            title: 'SDK Test Situation',
            description: 'Testing the Aivio SDK',
            metadata: { source: 'sdk-example', timestamp: new Date().toISOString() },
        });
        console.log(`✓ Created situation: ${situation.id}`);
        console.log(`  - Title: ${situation.title}`);
        console.log(`  - Status: ${situation.status}\n`);
        // 6. Add an observation
        console.log('6. Adding an observation...');
        const observation = await client.observations.create({
            situationId: situation.id,
            type: 'test',
            content: 'This is a test observation from the SDK example',
            confidence: 0.95,
            metadata: { automated: true },
        });
        console.log(`✓ Created observation: ${observation.id}`);
        console.log(`  - Type: ${observation.type}`);
        console.log(`  - Confidence: ${observation.confidence}\n`);
        // 7. Create a decision
        console.log('7. Creating a decision...');
        const decision = await client.decisions.create({
            situationId: situation.id,
            title: 'Test Decision',
            description: 'A decision created via SDK',
            rationale: 'Testing the SDK decision creation',
            priority: 'medium',
        });
        console.log(`✓ Created decision: ${decision.id}`);
        console.log(`  - Title: ${decision.title}`);
        console.log(`  - Priority: ${decision.priority}\n`);
        // 8. List situations
        console.log('8. Listing situations...');
        const situationsList = await client.situations.list({ limit: 5 });
        console.log(`✓ Found ${situationsList.total} situations`);
        console.log(`  - Showing ${situationsList.items.length} items\n`);
        // 9. Update situation
        console.log('9. Updating situation status...');
        const updated = await client.situations.update(situation.id, {
            status: 'in_progress',
        });
        console.log(`✓ Updated situation status: ${updated.status}\n`);
        // 10. List observations for situation
        console.log('10. Listing observations...');
        const observationsList = await client.observations.list({
            situationId: situation.id,
        });
        console.log(`✓ Found ${observationsList.total} observations for situation\n`);
        console.log('✅ All tests passed! SDK is working correctly.\n');
        // Cleanup
        console.log('Cleaning up test data...');
        await client.decisions.delete(decision.id);
        await client.observations.delete(observation.id);
        await client.situations.delete(situation.id);
        console.log('✓ Cleanup complete\n');
    }
    catch (error) {
        console.error('\n❌ Error:', error.message);
        if (error.response) {
            console.error('Response:', error.response.status, error.response.data);
        }
        process.exit(1);
    }
}
main();
