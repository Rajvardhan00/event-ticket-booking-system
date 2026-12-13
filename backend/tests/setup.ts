import path from 'node:path';

const testDbPath = path.resolve(__dirname, '../prisma/test.db');

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = `file:${testDbPath.replace(/\\/g, '/')}`;
process.env.JWT_SECRET = 'test-jwt-secret';
