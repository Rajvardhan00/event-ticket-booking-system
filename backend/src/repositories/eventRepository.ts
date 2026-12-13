import { Event, Prisma, PrismaClient } from '@prisma/client';
import { SearchEventsFilters } from '../validators/eventSchemas';

export interface CreateEventRecord {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  pricePaise: number;
  seatsAvailable: number;
}

export type UpdateEventRecord = Partial<CreateEventRecord>;

/**
 * Persistence access for Event records and booking counts.
 */
export class EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findById(id: string): Promise<Event | null> {
    return this.prisma.event.findUnique({ where: { id } });
  }

  findByEventCode(eventCode: string): Promise<Event | null> {
    return this.prisma.event.findUnique({ where: { eventCode } });
  }

  findUpcoming(now: Date): Promise<Event[]> {
    return this.prisma.event.findMany({
      where: { dateTime: { gt: now } },
      orderBy: { dateTime: 'asc' }
    });
  }

  searchUpcoming(now: Date, filters: SearchEventsFilters): Promise<Event[]> {
    const dateCondition: Prisma.DateTimeFilter = { gt: now };
    if (filters.dateFrom && filters.dateFrom > now) {
      dateCondition.gte = filters.dateFrom;
    }
    if (filters.dateTo) {
      dateCondition.lte = filters.dateTo;
    }

    const priceCondition: Prisma.IntFilter = {};
    if (filters.minPricePaise !== undefined) {
      priceCondition.gte = filters.minPricePaise;
    }
    if (filters.maxPricePaise !== undefined) {
      priceCondition.lte = filters.maxPricePaise;
    }

    const where: Prisma.EventWhereInput = {
      dateTime: dateCondition,
      ...(filters.name ? { name: { contains: filters.name } } : {}),
      ...(filters.venue ? { venue: { contains: filters.venue } } : {}),
      ...(filters.category ? { category: filters.category } : {}),
      ...(Object.keys(priceCondition).length > 0 ? { pricePaise: priceCondition } : {})
    };

    return this.prisma.event.findMany({
      where,
      orderBy: { dateTime: 'asc' }
    });
  }

  create(data: CreateEventRecord): Promise<Event> {
    return this.prisma.event.create({ data });
  }

  update(id: string, data: UpdateEventRecord): Promise<Event> {
    return this.prisma.event.update({ where: { id }, data });
  }

  incrementSeats(id: string, seats: number): Promise<Event> {
    return this.prisma.event.update({
      where: { id },
      data: { seatsAvailable: { increment: seats } }
    });
  }

  countBookingsForEvent(eventId: string): Promise<number> {
    return this.prisma.booking.count({ where: { eventId } });
  }

  async deleteById(id: string): Promise<void> {
    await this.prisma.event.delete({ where: { id } });
  }
}
