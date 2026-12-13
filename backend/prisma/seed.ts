import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

function daysFromNowUtc(days: number, utcHour: number, utcMinute = 0): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(utcHour, utcMinute, 0, 0);
  return d;
}

async function main(): Promise<void> {
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const userPasswordHash = await bcrypt.hash('User@123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@eventbook.in' },
    update: {},
    create: {
      name: 'EventBook Admin',
      email: 'admin@eventbook.in',
      passwordHash: adminPasswordHash,
      role: 'ADMIN'
    }
  });

  const demoUser = await prisma.user.upsert({
    where: { email: 'user@eventbook.in' },
    update: {},
    create: {
      name: 'Riya Kapoor',
      email: 'user@eventbook.in',
      passwordHash: userPasswordHash,
      role: 'USER'
    }
  });

  const sampleEvents = [
    {
      eventCode: 'CON-MUM-01',
      name: 'Prateek Kuhad — Silhouettes Tour',
      venue: 'Jio World Garden, Mumbai',
      category: 'concert',
      dateTime: daysFromNowUtc(4, 14, 0),
      pricePaise: 199900,
      seatsAvailable: 120
    },
    {
      eventCode: 'CONF-BLR-02',
      name: 'React & TypeScript India Summit',
      venue: 'Sheraton Grand, Bengaluru',
      category: 'conference',
      dateTime: daysFromNowUtc(8, 4, 30),
      pricePaise: 449900,
      seatsAvailable: 85
    },
    {
      eventCode: 'SPR-DEL-03',
      name: 'Pro Kabaddi Invitational Night',
      venue: 'Indira Gandhi Arena, New Delhi',
      category: 'sports',
      dateTime: daysFromNowUtc(11, 13, 30),
      pricePaise: 85000,
      seatsAvailable: 42
    },
    {
      eventCode: 'THE-MUM-04',
      name: 'Mughal-e-Azam: The Musical',
      venue: 'NCPA Jamshed Bhabha Theatre, Mumbai',
      category: 'theatre',
      dateTime: daysFromNowUtc(15, 13, 0),
      pricePaise: 250000,
      seatsAvailable: 0
    },
    {
      eventCode: 'CON-HYD-05',
      name: 'Anuv Jain Live Acoustic Evening',
      venue: 'Hitex Exhibition Centre, Hyderabad',
      category: 'concert',
      dateTime: daysFromNowUtc(20, 13, 30),
      pricePaise: 149900,
      seatsAvailable: 64
    },
    {
      eventCode: 'CONF-PUN-06',
      name: 'Cloud & Distributed Systems Workshop',
      venue: 'JW Marriott, Pune',
      category: 'conference',
      dateTime: daysFromNowUtc(25, 5, 0),
      pricePaise: 299900,
      seatsAvailable: 30
    }
  ];

  for (const evt of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: evt.eventCode },
      update: {},
      create: evt
    });
  }

  // Ensure demo user has at least one sample confirmed booking for UI preview if none exist yet.
  const existingBookings = await prisma.booking.count({ where: { userId: demoUser.id } });
  if (existingBookings === 0) {
    const firstEvent = await prisma.event.findUnique({ where: { eventCode: 'CON-MUM-01' } });
    if (firstEvent && firstEvent.seatsAvailable >= 2) {
      await prisma.$transaction([
        prisma.event.update({
          where: { id: firstEvent.id },
          data: { seatsAvailable: { decrement: 2 } }
        }),
        prisma.booking.create({
          data: {
            userId: demoUser.id,
            eventId: firstEvent.id,
            tickets: 2,
            totalPricePaise: firstEvent.pricePaise * 2,
            status: 'CONFIRMED'
          }
        })
      ]);
    }
  }

  console.log('Seeded EventBook admin, demo user, and sample upcoming events.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
