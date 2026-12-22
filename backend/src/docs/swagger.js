export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'FinTrack — Personal Finance Tracker API',
    version: '1.0.0',
    description:
      'REST API for the Full Stack Personal Finance Tracker assignment featuring JWT authentication, Role-Based Access Control (admin, user, read-only), PostgreSQL persistence, Redis caching (15m analytics, 1h categories), endpoint-specific rate limiting, and XSS/SQLi protection.',
  },
  servers: [
    { url: 'http://localhost:5000', description: 'Local Development Server' },
  ],
  tags: [
    { name: 'Auth', description: 'Registration, login, and profile (5 req / 15 min on login & register)' },
    { name: 'Transactions', description: 'CRUD, search, filter, sort & pagination (100 req / hour)' },
    { name: 'Categories', description: 'Transaction categories (Redis cached 1 hour)' },
    { name: 'Analytics', description: 'Monthly/yearly summaries & breakdowns (50 req / hour, Redis cached 15 min)' },
    { name: 'Users (Admin)', description: 'User & role management (admin only)' },
    { name: 'Metrics', description: 'Redis cache hit/miss & latency telemetry' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string', example: 'Alex Morgan' },
          email: { type: 'string', format: 'email', example: 'user@fintrack.app' },
          role: { type: 'string', enum: ['admin', 'user', 'read-only'] },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
      Transaction: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          user_id: { type: 'string', format: 'uuid' },
          category_id: { type: 'string', format: 'uuid', nullable: true },
          category_name: { type: 'string', example: 'Food & Dining' },
          category_color: { type: 'string', example: '#F59E0B' },
          type: { type: 'string', enum: ['income', 'expense'] },
          amount: { type: 'number', example: 640 },
          description: { type: 'string', example: 'Swiggy Dinner Order' },
          notes: { type: 'string', nullable: true, example: 'Paid via UPI — HDFC Bank' },
          transaction_date: { type: 'string', format: 'date', example: '2026-12-18' },
        },
      },
      TransactionInput: {
        type: 'object',
        required: ['type', 'amount', 'description', 'transactionDate'],
        properties: {
          type: { type: 'string', enum: ['income', 'expense'] },
          amount: { type: 'number', minimum: 0.01, example: 850 },
          description: { type: 'string', example: 'BigBasket Fresh Produce' },
          categoryId: { type: 'string', format: 'uuid', nullable: true },
          transactionDate: { type: 'string', format: 'date', example: '2026-12-20' },
          notes: { type: 'string', nullable: true, example: 'Paid via GPay — ICICI Bank' },
        },
      },
      Error: {
        type: 'object',
        properties: {
          error: { type: 'string' },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Metrics'],
        summary: 'Health check for API, PostgreSQL, and Redis',
        responses: { '200': { description: 'Service status' } },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user (default role: user)',
        description: 'Rate limited to 5 requests per 15 minutes.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Jordan Lee' },
                  email: { type: 'string', format: 'email', example: 'jordan@example.com' },
                  password: { type: 'string', minLength: 8, example: 'SecurePass123' },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Account created, JWT returned' },
          '400': { description: 'Validation error' },
          '409': { description: 'Email already exists' },
          '429': { description: 'Rate limit exceeded (5/15m)' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate and receive JWT',
        description: 'Rate limited to 5 requests per 15 minutes.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'user@fintrack.app' },
                  password: { type: 'string', example: 'User@123' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Authenticated with JWT' },
          '401': { description: 'Invalid credentials' },
          '429': { description: 'Rate limit exceeded (5/15m)' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Get current authenticated user profile',
        responses: {
          '200': { description: 'Current user profile' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/api/transactions': {
      get: {
        tags: ['Transactions'],
        security: [{ bearerAuth: [] }],
        summary: 'List transactions with search, filter, sort, and pagination',
        description: 'Accessible to all roles. Admins may pass `scope=all` to view all users.',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
          { name: 'mode', in: 'query', schema: { type: 'string', enum: ['paginated', 'virtual'] } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['income', 'expense'] } },
          { name: 'categoryId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['date', 'amount', 'description', 'category'] } },
          { name: 'sortOrder', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
          { name: 'scope', in: 'query', schema: { type: 'string', enum: ['personal', 'all'] } },
        ],
        responses: {
          '200': { description: 'Paginated transaction list and filtered summary' },
          '429': { description: 'Rate limit exceeded (100/hr)' },
        },
      },
      post: {
        tags: ['Transactions'],
        security: [{ bearerAuth: [] }],
        summary: 'Create a transaction (admin & user only)',
        description: 'Invalidates user and global analytics cache in Redis.',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/TransactionInput' } } },
        },
        responses: {
          '201': { description: 'Created transaction' },
          '403': { description: 'Forbidden for read-only role' },
        },
      },
    },
    '/api/transactions/{id}': {
      get: {
        tags: ['Transactions'],
        security: [{ bearerAuth: [] }],
        summary: 'Get transaction details by ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Transaction details' },
          '403': { description: 'Forbidden' },
          '404': { description: 'Not found' },
        },
      },
      put: {
        tags: ['Transactions'],
        security: [{ bearerAuth: [] }],
        summary: 'Update a transaction (admin & user only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/TransactionInput' } } },
        },
        responses: {
          '200': { description: 'Updated transaction' },
          '403': { description: 'Forbidden for read-only role' },
        },
      },
      delete: {
        tags: ['Transactions'],
        security: [{ bearerAuth: [] }],
        summary: 'Delete a transaction (admin & user only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Transaction deleted' },
          '403': { description: 'Forbidden for read-only role' },
        },
      },
    },
    '/api/categories': {
      get: {
        tags: ['Categories'],
        security: [{ bearerAuth: [] }],
        summary: 'List all categories (Redis cached for 1 hour)',
        parameters: [{ name: 'type', in: 'query', schema: { type: 'string', enum: ['income', 'expense'] } }],
        responses: {
          '200': { description: 'Categories list with X-Cache header' },
        },
      },
      post: {
        tags: ['Categories'],
        security: [{ bearerAuth: [] }],
        summary: 'Create a category (admin only)',
        responses: {
          '201': { description: 'Category created and cache invalidated' },
          '403': { description: 'Admin role required' },
        },
      },
    },
    '/api/categories/{id}': {
      delete: {
        tags: ['Categories'],
        security: [{ bearerAuth: [] }],
        summary: 'Delete a category (admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Category deleted and cache invalidated' },
          '403': { description: 'Admin role required' },
          '404': { description: 'Not found' },
        },
      },
    },
    '/api/analytics': {
      get: {
        tags: ['Analytics'],
        security: [{ bearerAuth: [] }],
        summary: 'Get financial analytics (Redis cached for 15 minutes)',
        description: 'Accessible to all roles including read-only. Rate limited to 50 req/hr.',
        parameters: [
          { name: 'period', in: 'query', schema: { type: 'string', enum: ['monthly', 'yearly'], default: 'monthly' } },
          { name: 'year', in: 'query', schema: { type: 'integer', example: 2026 } },
          { name: 'month', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 12, example: 12 }, description: 'Optional month (1-12) for single-month deep-dive analytics & daily trends' },
          { name: 'scope', in: 'query', schema: { type: 'string', enum: ['personal', 'all'] } },
        ],
        responses: {
          '200': { description: 'Analytics payload with X-Cache: HIT/MISS header' },
          '429': { description: 'Rate limit exceeded (50/hr)' },
        },
      },
    },
    '/api/users': {
      get: {
        tags: ['Users (Admin)'],
        security: [{ bearerAuth: [] }],
        summary: 'List all users with balances & transaction counts (admin only)',
        responses: {
          '200': { description: 'Users list' },
          '403': { description: 'Admin role required' },
        },
      },
    },
    '/api/users/{id}/role': {
      patch: {
        tags: ['Users (Admin)'],
        security: [{ bearerAuth: [] }],
        summary: 'Change a user role (admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Updated user' }, '403': { description: 'Admin role required' } },
      },
    },
    '/api/users/{id}': {
      delete: {
        tags: ['Users (Admin)'],
        security: [{ bearerAuth: [] }],
        summary: 'Delete a user account and invalidate analytics cache (admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'User deleted' },
          '400': { description: 'Cannot delete own active account' },
          '403': { description: 'Admin role required' },
          '404': { description: 'Not found' },
        },
      },
    },
    '/api/metrics/cache': {
      get: {
        tags: ['Metrics'],
        security: [{ bearerAuth: [] }],
        summary: 'Get live Redis cache effectiveness metrics',
        responses: { '200': { description: 'Cache hit rate, latency, active keys, recent events' } },
      },
    },
    '/api/metrics/cache/flush': {
      post: {
        tags: ['Metrics'],
        security: [{ bearerAuth: [] }],
        summary: 'Flush application Redis cache keys (admin only)',
        responses: { '200': { description: 'Cache flushed' }, '403': { description: 'Admin role required' } },
      },
    },
  },
};

