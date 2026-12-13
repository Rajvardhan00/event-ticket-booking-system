import { BookingRepository, BookingWithEvent } from '../repositories/bookingRepository';
import { Clock } from '../utils/clock';

/**
 * Business logic for ticket booking, listing user bookings, and cancellations.
 */
export class BookingService {
  constructor(
    private readonly bookingRepository: BookingRepository,
    private readonly clock: Clock
  ) {}

  bookTickets(userId: string, eventId: string, tickets: number): Promise<BookingWithEvent> {
    return this.bookingRepository.bookTicketsAtomic({
      userId,
      eventId,
      tickets,
      now: this.clock.now()
    });
  }

  getMyBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.bookingRepository.findByUserId(userId);
  }

  cancelBooking(userId: string, bookingId: string): Promise<BookingWithEvent> {
    return this.bookingRepository.cancelBookingAtomic({
      bookingId,
      userId,
      now: this.clock.now()
    });
  }
}
