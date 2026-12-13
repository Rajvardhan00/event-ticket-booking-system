import { BookingService } from '../services/bookingService';
import { asyncHandler } from '../utils/asyncHandler';
import { UnauthorizedError } from '../utils/errors';
import { bookTicketsSchema } from '../validators/bookingSchemas';

/**
 * HTTP controller for booking creation, listing, and cancellation.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  bookForEvent = asyncHandler(async (req, res) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const { tickets } = bookTicketsSchema.parse(req.body);
    const booking = await this.bookingService.bookTickets(req.user.id, req.params.id, tickets);
    res.status(201).json({ booking });
  });

  getMyBookings = asyncHandler(async (req, res) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const bookings = await this.bookingService.getMyBookings(req.user.id);
    res.status(200).json({ bookings });
  });

  cancelBooking = asyncHandler(async (req, res) => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const booking = await this.bookingService.cancelBooking(req.user.id, req.params.id);
    res.status(200).json({ booking });
  });
}
