import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createPrismaClient } from '../src/db/prisma';
import { Clock } from '../src/utils/clock';
import { createUserWithToken } from './helpers/auth';
import { resetDatabase } from './helpers/db';

describe('Events API', () => {
  const prisma = createPrismaClient();
  let currentTime = new Date('2026-12-15T10:00:00.000Z');
  const fakeClock: Clock = {
    now: () => new Date(currentTime.getTime())
  };
  const app = createApp({ prisma, clock: fakeClock });

  let adminToken: string;
  let userToken: string;
  let userId: string;

  beforeEach(async () => {
    currentTime = new Date('2026-12-15T10:00:00.000Z');
    await resetDatabase(prisma);
    const admin = await createUserWithToken(prisma, { role: 'ADMIN', email: 'admin@test.com' });
    const user = await createUserWithToken(prisma, { role: 'USER', email: 'user@test.com' });
    adminToken = admin.token;
    userToken = user.token;
    userId = user.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const sampleEvent = {
    eventCode: 'CON-2026-01',
    name: 'Arijit Singh Live',
    venue: 'DY Patil Stadium, Mumbai',
    category: '  CoNcErT  ',
    dateTime: '2026-12-20T14:30:00.000Z',
    pricePaise: 249900,
    seatsAvailable: 100
  };

  it('requires authentication for all event endpoints', async () => {
    const listRes = await request(app).get('/api/events');
    const searchRes = await request(app).get('/api/events/search');
    const createRes = await request(app).post('/api/events').send(sampleEvent);
    const updateRes = await request(app).put('/api/events/evt1').send({ name: 'X' });
    const deleteRes = await request(app).delete('/api/events/evt1');
    const addSeatsRes = await request(app).post('/api/events/evt1/add-seats').send({ seats: 10 });

    expect(listRes.status).toBe(401);
    expect(searchRes.status).toBe(401);
    expect(createRes.status).toBe(401);
    expect(updateRes.status).toBe(401);
    expect(deleteRes.status).toBe(401);
    expect(addSeatsRes.status).toBe(401);
  });

  describe('POST /api/events', () => {
    it('forbids non-admin users with 403', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(sampleEvent);

      expect(res.status).toBe(403);
    });

    it('creates an event with trimmed & lowercased category and integer paise', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        id: expect.any(String),
        eventCode: 'CON-2026-01',
        name: 'Arijit Singh Live',
        venue: 'DY Patil Stadium, Mumbai',
        category: 'concert',
        dateTime: '2026-12-20T14:30:00.000Z',
        pricePaise: 249900,
        seatsAvailable: 100
      });
    });

    it('rejects duplicate eventCode with 409 Conflict', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleEvent);

      const dup = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sampleEvent, name: 'Different Show' });

      expect(dup.status).toBe(409);
      expect(dup.body.error).toMatch(/code/i);
    });

    it('rejects creating an event in the past with 400', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...sampleEvent,
          dateTime: '2026-12-15T09:59:59.000Z'
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|future/i);
    });

    it('rejects non-integer paise or negative seats with 400', async () => {
      const floatPrice = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sampleEvent, pricePaise: 199.5 });

      expect(floatPrice.status).toBe(400);

      const negSeats = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...sampleEvent, seatsAvailable: -1 });

      expect(negSeats.status).toBe(400);
    });
  });

  describe('GET /api/events and GET /api/events/search', () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-01',
            name: 'Past Concert',
            venue: 'Old Hall, Mumbai',
            category: 'concert',
            dateTime: new Date('2026-12-15T09:00:00.000Z'),
            pricePaise: 100000,
            seatsAvailable: 50
          },
          {
            eventCode: 'CON-01',
            name: 'Indie Rock Night',
            venue: 'Hard Rock Cafe, Mumbai',
            category: 'concert',
            dateTime: new Date('2026-12-18T14:00:00.000Z'),
            pricePaise: 150000,
            seatsAvailable: 40
          },
          {
            eventCode: 'CONF-01',
            name: 'React India Summit',
            venue: 'Taj Convention, Goa',
            category: 'conference',
            dateTime: new Date('2026-12-22T04:30:00.000Z'),
            pricePaise: 500000,
            seatsAvailable: 200
          },
          {
            eventCode: 'SPR-01',
            name: 'Mumbai Marathon Expo',
            venue: 'BKC Ground, Mumbai',
            category: 'sports',
            dateTime: new Date('2026-12-25T06:00:00.000Z'),
            pricePaise: 50000,
            seatsAvailable: 500
          }
        ]
      });
    });

    it('GET /api/events returns only upcoming events sorted ascending by dateTime', async () => {
      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CON-01',
        'CONF-01',
        'SPR-01'
      ]);
    });

    it('GET /api/events/search always excludes started events', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ category: 'concert' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CON-01']);

      // Advance clock past CON-01 as well
      currentTime = new Date('2026-12-18T15:00:00.000Z');
      const resAfter = await request(app)
        .get('/api/events/search')
        .query({ category: 'concert' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(resAfter.status).toBe(200);
      expect(resAfter.body.events).toEqual([]);
    });

    it('searches case-insensitively on name, venue, and trimmed/lowercased category', async () => {
      const byName = await request(app)
        .get('/api/events/search')
        .query({ name: 'REACT' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CONF-01']);

      const byVenue = await request(app)
        .get('/api/events/search')
        .query({ venue: 'mumbai' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CON-01',
        'SPR-01'
      ]);

      const byCategory = await request(app)
        .get('/api/events/search')
        .query({ category: '  CoNfErEnCe ' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CONF-01'
      ]);
    });

    it('filters by UTC YYYY-MM-DD date range and integer paise price range', async () => {
      const byDate = await request(app)
        .get('/api/events/search')
        .query({ dateFrom: '2026-12-20', dateTo: '2026-12-23' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDate.status).toBe(200);
      expect(byDate.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CONF-01']);

      const byPrice = await request(app)
        .get('/api/events/search')
        .query({ minPricePaise: '100000', maxPricePaise: '200000' })
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CON-01']);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('updates event details (Admin only), normalizes category, and rejects past dateTime or duplicate eventCode', async () => {
      const created = await prisma.event.create({
        data: {
          eventCode: 'THE-01',
          name: 'Hamlet',
          venue: 'Prithvi Theatre',
          category: 'theatre',
          dateTime: new Date('2026-12-20T18:00:00.000Z'),
          pricePaise: 80000,
          seatsAvailable: 60
        }
      });

      await prisma.event.create({
        data: {
          eventCode: 'THE-02',
          name: 'Macbeth',
          venue: 'NCPA',
          category: 'theatre',
          dateTime: new Date('2026-12-21T18:00:00.000Z'),
          pricePaise: 90000,
          seatsAvailable: 60
        }
      });

      const forbidden = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Unauthorized Edit' });
      expect(forbidden.status).toBe(403);

      const pastDate = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: '2026-12-10T10:00:00.000Z' });
      expect(pastDate.status).toBe(400);

      const dupCode = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'THE-02' });
      expect(dupCode.status).toBe(409);

      const ok = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Hamlet Special', category: '  DRAMA  ', pricePaise: 95000 });
      expect(ok.status).toBe(200);
      expect(ok.body.event).toMatchObject({
        name: 'Hamlet Special',
        category: 'drama',
        pricePaise: 95000
      });
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('adds seats for upcoming event (Admin only) and returns 409 for started event', async () => {
      const upcoming = await prisma.event.create({
        data: {
          eventCode: 'SEAT-01',
          name: 'Tech Talk',
          venue: 'Auditorium',
          category: 'conference',
          dateTime: new Date('2026-12-20T10:00:00.000Z'),
          pricePaise: 0,
          seatsAvailable: 10
        }
      });

      const started = await prisma.event.create({
        data: {
          eventCode: 'SEAT-02',
          name: 'Started Talk',
          venue: 'Auditorium',
          category: 'conference',
          dateTime: new Date('2026-12-15T10:00:00.000Z'),
          pricePaise: 0,
          seatsAvailable: 10
        }
      });

      const forbidden = await request(app)
        .post(`/api/events/${upcoming.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 25 });
      expect(forbidden.status).toBe(403);

      const added = await request(app)
        .post(`/api/events/${upcoming.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 });
      expect(added.status).toBe(200);
      expect(added.body.event.seatsAvailable).toBe(35);

      const startedRes = await request(app)
        .post(`/api/events/${started.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 });
      expect(startedRes.status).toBe(409);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('deletes event with no bookings, and returns 409 when any booking (confirmed or cancelled) exists', async () => {
      const cleanEvent = await prisma.event.create({
        data: {
          eventCode: 'DEL-01',
          name: 'Deletable Event',
          venue: 'Hall A',
          category: 'concert',
          dateTime: new Date('2026-12-20T10:00:00.000Z'),
          pricePaise: 50000,
          seatsAvailable: 20
        }
      });

      const cancelledBookedEvent = await prisma.event.create({
        data: {
          eventCode: 'DEL-02',
          name: 'Cancelled Booking Event',
          venue: 'Hall B',
          category: 'concert',
          dateTime: new Date('2026-12-20T10:00:00.000Z'),
          pricePaise: 50000,
          seatsAvailable: 20
        }
      });

      await prisma.booking.create({
        data: {
          userId,
          eventId: cancelledBookedEvent.id,
          tickets: 2,
          totalPricePaise: 100000,
          status: 'CANCELLED',
          cancelledAt: new Date('2026-12-14T10:00:00.000Z')
        }
      });

      const forbidden = await request(app)
        .delete(`/api/events/${cleanEvent.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(forbidden.status).toBe(403);

      const conflict = await request(app)
        .delete(`/api/events/${cancelledBookedEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(conflict.status).toBe(409);

      const deleted = await request(app)
        .delete(`/api/events/${cleanEvent.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleted.status).toBe(200);
    });
  });
});
