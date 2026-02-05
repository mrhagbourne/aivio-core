import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Aivio Core API',
      version: '0.1.0-alpha',
      description: `
Domain-agnostic decision intelligence platform providing:
- Multi-tenant situation, observation, and decision tracking
- Agent-driven AI analysis and recommendations
- Event-driven architecture with Pub/Sub integration
- Firebase-backed data persistence with security isolation
      `.trim(),
      contact: {
        name: 'Aivio Core API Support',
      },
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server',
      },
      {
        url: 'https://api.aivio.example.com',
        description: 'Production server (example)',
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Firebase ID token with custom claims (tenantId, roles[])',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'string',
              description: 'Error message',
            },
            code: {
              type: 'string',
              description: 'Error code',
            },
          },
        },
        Situation: {
          type: 'object',
          required: ['id', 'tenantId', 'type', 'title', 'status', 'createdAt', 'updatedAt'],
          properties: {
            id: {
              type: 'string',
              description: 'Unique situation identifier',
            },
            tenantId: {
              type: 'string',
              description: 'Tenant isolation identifier',
            },
            type: {
              type: 'string',
              description: 'Domain-specific situation type (e.g., "vessel-delay", "insurance-claim")',
            },
            title: {
              type: 'string',
              description: 'Human-readable situation title',
            },
            description: {
              type: 'string',
              description: 'Detailed situation description',
            },
            status: {
              type: 'string',
              enum: ['open', 'closed'],
              description: 'Current situation status',
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
              description: 'ISO 8601 timestamp',
            },
            updatedAt: {
              type: 'string',
              format: 'date-time',
              description: 'ISO 8601 timestamp',
            },
            metadata: {
              type: 'object',
              additionalProperties: true,
              description: 'Domain-specific additional data',
            },
          },
        },
        CreateSituation: {
          type: 'object',
          required: ['type', 'title'],
          properties: {
            type: {
              type: 'string',
              minLength: 1,
              example: 'vessel-delay',
            },
            title: {
              type: 'string',
              minLength: 1,
              example: 'MV Atlantic delayed at port',
            },
            description: {
              type: 'string',
              example: 'Vessel experiencing mechanical issues requiring repair',
            },
            metadata: {
              type: 'object',
              additionalProperties: true,
              example: {
                vesselName: 'MV Atlantic',
                eta: '2026-02-10T14:00:00Z',
              },
            },
          },
        },
        UpdateSituation: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              minLength: 1,
            },
            description: {
              type: 'string',
            },
            metadata: {
              type: 'object',
              additionalProperties: true,
            },
          },
        },
        Observation: {
          type: 'object',
          required: ['id', 'tenantId', 'situationId', 'type', 'content', 'createdAt'],
          properties: {
            id: {
              type: 'string',
            },
            tenantId: {
              type: 'string',
            },
            situationId: {
              type: 'string',
              description: 'Parent situation reference',
            },
            type: {
              type: 'string',
              description: 'Observation type (e.g., "user-input", "sensor-reading", "external-api")',
            },
            content: {
              type: 'object',
              additionalProperties: true,
              description: 'Observation payload',
            },
            source: {
              type: 'string',
              description: 'Origin of observation (user ID, system name, etc.)',
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
            },
          },
        },
        CreateObservation: {
          type: 'object',
          required: ['situationId', 'type', 'content'],
          properties: {
            situationId: {
              type: 'string',
              example: 'sit_abc123',
            },
            type: {
              type: 'string',
              example: 'user-input',
            },
            content: {
              type: 'object',
              additionalProperties: true,
              example: {
                note: 'Contacted port authority, repair will take 48 hours',
              },
            },
            source: {
              type: 'string',
              example: 'user:john@example.com',
            },
          },
        },
        Decision: {
          type: 'object',
          required: ['id', 'tenantId', 'situationId', 'type', 'outcome', 'createdAt'],
          properties: {
            id: {
              type: 'string',
            },
            tenantId: {
              type: 'string',
            },
            situationId: {
              type: 'string',
            },
            type: {
              type: 'string',
              description: 'Decision type (e.g., "manual-approval", "automated-routing")',
            },
            outcome: {
              type: 'object',
              additionalProperties: true,
              description: 'Decision result data',
            },
            reasoning: {
              type: 'string',
              description: 'Explanation or justification',
            },
            confidence: {
              type: 'number',
              format: 'float',
              minimum: 0,
              maximum: 1,
              description: 'Confidence score (0-1)',
            },
            madeBy: {
              type: 'string',
              description: 'Decision maker (user ID or agent ID)',
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
            },
          },
        },
        CreateDecision: {
          type: 'object',
          required: ['situationId', 'type', 'outcome'],
          properties: {
            situationId: {
              type: 'string',
            },
            type: {
              type: 'string',
            },
            outcome: {
              type: 'object',
              additionalProperties: true,
            },
            reasoning: {
              type: 'string',
            },
            confidence: {
              type: 'number',
              format: 'float',
              minimum: 0,
              maximum: 1,
            },
            madeBy: {
              type: 'string',
            },
          },
        },
        AgentRun: {
          type: 'object',
          required: ['id', 'tenantId', 'situationId', 'agentType', 'status', 'startedAt'],
          properties: {
            id: {
              type: 'string',
            },
            tenantId: {
              type: 'string',
            },
            situationId: {
              type: 'string',
            },
            agentType: {
              type: 'string',
              description: 'Agent identifier (e.g., "risk-analyzer", "route-optimizer")',
            },
            status: {
              type: 'string',
              enum: ['pending', 'running', 'completed', 'failed'],
            },
            input: {
              type: 'object',
              additionalProperties: true,
              description: 'Agent input parameters',
            },
            output: {
              type: 'object',
              additionalProperties: true,
              description: 'Agent results',
            },
            error: {
              type: 'string',
              description: 'Error message if failed',
            },
            startedAt: {
              type: 'string',
              format: 'date-time',
            },
            completedAt: {
              type: 'string',
              format: 'date-time',
            },
          },
        },
        CreateAgentRun: {
          type: 'object',
          required: ['situationId', 'agentType'],
          properties: {
            situationId: {
              type: 'string',
            },
            agentType: {
              type: 'string',
            },
            input: {
              type: 'object',
              additionalProperties: true,
            },
          },
        },
        UserInfo: {
          type: 'object',
          properties: {
            uid: {
              type: 'string',
              description: 'Firebase user ID',
            },
            email: {
              type: 'string',
              format: 'email',
            },
            tenantId: {
              type: 'string',
              description: 'User\'s tenant ID from custom claims',
            },
            roles: {
              type: 'array',
              items: {
                type: 'string',
                enum: ['TENANT_ADMIN', 'TENANT_USER', 'EXTERNAL_VIEWER', 'SYSTEM'],
              },
              description: 'User roles from custom claims',
            },
          },
        },
      },
    },
    security: [
      {
        BearerAuth: [],
      },
    ],
    tags: [
      {
        name: 'Health',
        description: 'System health and status',
      },
      {
        name: 'User',
        description: 'User authentication and profile',
      },
      {
        name: 'Situations',
        description: 'Situation lifecycle management',
      },
      {
        name: 'Observations',
        description: 'Observation data collection',
      },
      {
        name: 'Decisions',
        description: 'Decision tracking',
      },
      {
        name: 'Agent Runs',
        description: 'AI agent execution',
      },
    ],
  },
  apis: ['./src/api/**/*.ts', './src/index.ts'], // Path to files with API doc comments
};

export const swaggerSpec = swaggerJsdoc(options);
