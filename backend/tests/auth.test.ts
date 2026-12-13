import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createPrismaClient } from '../src/db/prisma';
import { resetDatabase } from './helpers/db';

describe('Auth API', () => {
  const prisma = createPrismaClient();
  const app = createApp({ prisma });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new USER with hashed password and returns JWT without passwordHash', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Aarav Sharma',
        email: '  Aarav@Example.com  ',
        password: 'password123'
      });

      expect(res.status).toBe(201);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user).toEqual({
        id: expect.any(String),
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        role: 'USER'
      });
      expect(res.body.user.passwordHash).toBeUndefined();

      const saved = await prisma.user.findUnique({ where: { email: 'aarav@example.com' } });
      expect(saved).not.toBeNull();
      expect(saved!.passwordHash).not.toBe('password123');
      expect(await bcrypt.compare('password123', saved!.passwordHash)).toBe(true);
    });

    it('rejects registration when role field is provided (strict schema -> 400)', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Hacker',
        email: 'hacker@example.com',
        password: 'password123',
        role: 'ADMIN'
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('rejects registration when any unknown field is provided (strict schema -> 400)', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Extra',
        email: 'extra@example.com',
        password: 'password123',
        isAdmin: true
      });

      expect(res.status).toBe(400);
    });

    it('rejects invalid email or short password with 400', async () => {
      const badEmail = await request(app).post('/api/auth/register').send({
        name: 'Test',
        email: 'not-an-email',
        password: 'password123'
      });
      expect(badEmail.status).toBe(400);

      const shortPassword = await request(app).post('/api/auth/register').send({
        name: 'Test',
        email: 'valid@example.com',
        password: '123'
      });
      expect(shortPassword.status).toBe(400);
    });

    it('rejects duplicate email with 409 Conflict', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'First',
        email: 'dup@example.com',
        password: 'password123'
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Second',
        email: 'DUP@example.com',
        password: 'password456'
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/email/i);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Priya Nair',
        email: 'priya@example.com',
        password: 'secretPassword1'
      });
    });

    it('logs in with valid credentials and returns JWT and user profile', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: '  PRIYA@example.com ',
        password: 'secretPassword1'
      });

      expect(res.status).toBe(200);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user).toEqual({
        id: expect.any(String),
        name: 'Priya Nair',
        email: 'priya@example.com',
        role: 'USER'
      });
    });

    it('returns 401 for wrong password or unknown email', async () => {
      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'priya@example.com',
        password: 'wrongPassword'
      });
      expect(wrongPass.status).toBe(401);

      const unknownUser = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'secretPassword1'
      });
      expect(unknownUser.status).toBe(401);
    });

    it('rejects unknown fields in login body with 400', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'priya@example.com',
        password: 'secretPassword1',
        extra: 'nope'
      });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 401 when token is missing or invalid, and 200 with user when valid', async () => {
      const noToken = await request(app).get('/api/auth/me');
      expect(noToken.status).toBe(401);

      const badToken = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(badToken.status).toBe(401);

      const reg = await request(app).post('/api/auth/register').send({
        name: 'Me User',
        email: 'me@example.com',
        password: 'password123'
      });

      const valid = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${reg.body.token}`);
      expect(valid.status).toBe(200);
      expect(valid.body.user).toEqual({
        id: reg.body.user.id,
        name: 'Me User',
        email: 'me@example.com',
        role: 'USER'
      });
    });
  });
});
