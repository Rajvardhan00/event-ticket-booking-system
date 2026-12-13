import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createPrismaClient } from '../src/db/prisma';
import { Clock } from '../src/utils/clock';
import { createUserWithToken } from './helpers/auth';
import { resetDatabase } from './helpers/db';

describe('Bookings API', () => {
  const prisma = createPrismaClient();
  let currentTime = new Date('2026-12-15T10:00:00.000Z');
  const fakeClock: Clock = {
    now: () => new Date(currentTime.getTime())
  };
  const app = createApp({ prisma, clock: fakeClock });

  let userToken: string;
  let userId: string;
  let otherUserToken: string;

  beforeEach(async () => {
    currentTime = new Date('2026-12-15T10:00:00.000Z');
    await resetDatabase(prisma);
    const user = await createUserWithToken(prisma, { role: 'USER', email: 'buyer@test.com' });
    const other = await createUserWithToken(prisma, { role: 'USER', email: 'other@test.com' });
    userToken = user.token;
    userId = user.id;
    otherUserToken = other.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('requires authentication for booking endpoints', async () => {
    const bookRes = await request(app).post('/api/events/e1/book').send({ tickets: 1 });
    const meRes = await request(app).get('/api/bookings/me');
    const cancelRes = await request(app).post('/api/bookings/b1/cancel');

    expect(bookRes.status).toBe(401);
    expect(meRes.status).toBe(401);
    expect(cancelRes.status).toBe(401);
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements seatsAvailable, and snapshots totalPricePaise and bookedAt', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'BK-01',
          name: 'Acoustic Evening',
          venue: 'Blue Frog',
          category: 'concert',
          dateTime: new Date('2026-12-20T14:00:00.000Z'),
          pricePaise: 125000,
          seatsAvailable: 10
        }
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        id: expect.any(String),
        userId,
        eventId: event.id,
        tickets: 3,
        totalPricePaise: 375000,
        status: 'CONFIRMED',
        bookedAt: '2026-12-15T10:00:00.000Z'
      });

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(7);
    });

    it('rejects invalid ticket counts (0, negative, float, unknown fields) without changing seats', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'BK-02',
          name: 'Validation Show',
          venue: 'Studio',
          category: 'theatre',
          dateTime: new Date('2026-12-20T14:00:00.000Z'),
          pricePaise: 50000,
          seatsAvailable: 5
        }
      });

      for (const payload of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: 1, extra: true }]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send(payload);
        expect(res.status).toBe(400);
      }

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(5);
    });

    it('rejects booking when tickets exceed seatsAvailable without changing seats', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'BK-03',
          name: 'Small Venue',
          venue: 'Room 1',
          category: 'conference',
          dateTime: new Date('2026-12-20T14:00:00.000Z'),
          pricePaise: 100000,
          seatsAvailable: 2
        }
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(409);
      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(2);
    });

    it('rejects booking an event that has already started', async () => {
      const started = await prisma.event.create({
        data: {
          eventCode: 'BK-PAST',
          name: 'Started Event',
          venue: 'Arena',
          category: 'sports',
          dateTime: new Date('2026-12-15T10:00:00.000Z'),
          pricePaise: 50000,
          seatsAvailable: 20
        }
      });

      const res = await request(app)
        .post(`/api/events/${started.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      const unchanged = await prisma.event.findUnique({ where: { id: started.id } });
      expect(unchanged?.seatsAvailable).toBe(20);
    });

    it('returns 404 when booking a non-existent event', async () => {
      const res = await request(app)
        .post('/api/events/non-existent-id/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the logged-in user bookings with event details', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'ME-01',
          name: 'Comedy Night',
          venue: 'Canvas Laugh Club',
          category: 'theatre',
          dateTime: new Date('2026-12-20T14:00:00.000Z'),
          pricePaise: 75000,
          seatsAvailable: 20
        }
      });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ tickets: 1 });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0]).toMatchObject({
        userId,
        tickets: 2,
        totalPricePaise: 150000,
        status: 'CONFIRMED',
        event: {
          id: event.id,
          eventCode: 'ME-01',
          name: 'Comedy Night'
        }
      });
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels own upcoming booking, returns seats, and rejects cancelling twice', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CAN-01',
          name: 'Jazz Fest',
          venue: 'Jio Garden',
          category: 'concert',
          dateTime: new Date('2026-12-20T14:00:00.000Z'),
          pricePaise: 100000,
          seatsAvailable: 10
        }
      });

      const booked = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });

      const bookingId = booked.body.booking.id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking).toMatchObject({
        id: bookingId,
        status: 'CANCELLED',
        cancelledAt: '2026-12-15T10:00:00.000Z'
      });

      const eventAfter = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfter?.seatsAvailable).toBe(10);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(secondCancel.status).toBe(409);
      const eventAfterSecond = await prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfterSecond?.seatsAvailable).toBe(10);
    });

    it('forbids another user from cancelling someone else booking (403)', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CAN-02',
          name: 'Opera Night',
          venue: 'NCPA',
          category: 'theatre',
          dateTime: new Date('2026-12-20T14:00:00.000Z'),
          pricePaise: 200000,
          seatsAvailable: 10
        }
      });

      const booked = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      const res = await request(app)
        .post(`/api/bookings/${booked.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);

      expect(res.status).toBe(403);
      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(8);
    });

    it('rejects cancelling a booking after the event has started (400)', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'CAN-03',
          name: 'Deadline Event',
          venue: 'Hall',
          category: 'conference',
          dateTime: new Date('2026-12-16T10:00:00.000Z'),
          pricePaise: 50000,
          seatsAvailable: 10
        }
      });

      const booked = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      // Advance clock to event start time
      currentTime = new Date('2026-12-16T10:00:00.000Z');

      const res = await request(app)
        .post(`/api/bookings/${booked.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(400);
      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(8);
    });
  });

  describe('Concurrency & atomic Prisma transactions', () => {
    it('prevents overselling and returns zero 500s under parallel booking requests', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'RACE-BOOK',
          name: 'Hot Ticket Show',
          venue: 'Arena',
          category: 'concert',
          dateTime: new Date('2026-12-20T14:00:00.000Z'),
          pricePaise: 100000,
          seatsAvailable: 5
        }
      });

      const attempts = Array.from({ length: 10 }, () =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 2 })
      );

      const responses = await Promise.all(attempts);
      const statuses = responses.map((r) => r.status);

      expect(statuses.every((s) => s === 201 || s === 409)).toBe(true);
      expect(statuses.filter((s) => s === 201)).toHaveLength(2);
      expect(statuses.filter((s) => s === 409)).toHaveLength(8);

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(1);

      const bookings = await prisma.booking.findMany({ where: { eventId: event.id } });
      expect(bookings).toHaveLength(2);
    });

    it('prevents double-refund and returns zero 500s under parallel cancel requests', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'RACE-CANCEL',
          name: 'Cancel Race Show',
          venue: 'Arena',
          category: 'concert',
          dateTime: new Date('2026-12-20T14:00:00.000Z'),
          pricePaise: 100000,
          seatsAvailable: 10
        }
      });

      const booked = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      const bookingId = booked.body.booking.id;

      const attempts = Array.from({ length: 8 }, () =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userToken}`)
      );

      const responses = await Promise.all(attempts);
      const statuses = responses.map((r) => r.status);

      expect(statuses.every((s) => s === 200 || s === 409)).toBe(true);
      expect(statuses.filter((s) => s === 200)).toHaveLength(1);
      expect(statuses.filter((s) => s === 409)).toHaveLength(7);

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(10);
    });
  });
});
