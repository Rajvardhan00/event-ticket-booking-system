import { Booking, Event, PrismaClient } from '@prisma/client';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError
} from '../utils/errors';
import { withSqliteRetry } from '../utils/sqliteRetry';

export type BookingWithEvent = Booking & { event: Event };

export interface BookTicketsParams {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export interface CancelBookingParams {
  bookingId: string;
  userId: string;
  now: Date;
}

/**
 * Persistence access and atomic transactional operations for Booking records.
 */
export class BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findByUserId(userId: string): Promise<BookingWithEvent[]> {
    return this.prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' }
    });
  }

  bookTicketsAtomic({ userId, eventId, tickets, now }: BookTicketsParams): Promise<BookingWithEvent> {
    return withSqliteRetry(() =>
      this.prisma.$transaction(async (tx) => {
        // Perform the conditional seat decrement first so SQLite takes a write lock up front.
        const updated = await tx.event.updateMany({
          where: {
            id: eventId,
            seatsAvailable: { gte: tickets },
            dateTime: { gt: now }
          },
          data: {
            seatsAvailable: { decrement: tickets }
          }
        });

        if (updated.count === 0) {
          const event = await tx.event.findUnique({ where: { id: eventId } });
          if (!event) {
            throw new NotFoundError('Event not found');
          }
          if (event.dateTime <= now) {
            throw new BadRequestError('Cannot book tickets for an event that has already started');
          }
          throw new ConflictError('Not enough seats available');
        }

        const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
        const totalPricePaise = event.pricePaise * tickets;

        return tx.booking.create({
          data: {
            userId,
            eventId,
            tickets,
            totalPricePaise,
            bookedAt: now,
            status: 'CONFIRMED'
          },
          include: { event: true }
        });
      })
    );
  }

  cancelBookingAtomic({
    bookingId,
    userId,
    now
  }: CancelBookingParams): Promise<BookingWithEvent> {
    return withSqliteRetry(() =>
      this.prisma.$transaction(async (tx) => {
        // Flip CONFIRMED -> CANCELLED conditionally first to avoid double-cancellation races.
        const updated = await tx.booking.updateMany({
          where: {
            id: bookingId,
            userId,
            status: 'CONFIRMED'
          },
          data: {
            status: 'CANCELLED',
            cancelledAt: now
          }
        });

        if (updated.count === 0) {
          const existing = await tx.booking.findUnique({ where: { id: bookingId } });
          if (!existing) {
            throw new NotFoundError('Booking not found');
          }
          if (existing.userId !== userId) {
            throw new ForbiddenError('You can only cancel your own bookings');
          }
          throw new ConflictError('Booking is already cancelled');
        }

        const cancelledBooking = await tx.booking.findUniqueOrThrow({
          where: { id: bookingId },
          include: { event: true }
        });

        if (cancelledBooking.event.dateTime <= now) {
          throw new BadRequestError('Cannot cancel a booking after the event has started');
        }

        const updatedEvent = await tx.event.update({
          where: { id: cancelledBooking.eventId },
          data: { seatsAvailable: { increment: cancelledBooking.tickets } }
        });

        return {
          ...cancelledBooking,
          event: updatedEvent
        };
      })
    );
  }
}
