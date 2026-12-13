import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createPrismaClient } from '../src/db/prisma';

describe('Backend setup and health smoke test', () => {
  const prisma = createPrismaClient();
  const app = createApp({ prisma });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('uses a separate SQLite test database file instead of dev.db', () => {
    const expectedDb = path.resolve(__dirname, '../prisma/test.db').replace(/\\/g, '/');
    expect(process.env.DATABASE_URL).toBe(`file:${expectedDb}`);
    expect(process.env.DATABASE_URL).not.toContain('dev.db');
  });

  it('GET /api/health returns 200 with connected database status', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      database: 'connected'
    });
  });

  it('returns 404 JSON error for unknown routes via central error handler', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: 'Route not found'
    });
  });
});
