import { NextFunction, Request, Response } from 'express';
import { BookingService } from '../services/bookingService';
import { UnauthorizedError } from '../utils/errors';
import { bookTicketsSchema } from '../validators/bookingSchemas';

/**
 * HTTP controller for booking creation, listing, and cancellation.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  bookForEvent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const { tickets } = bookTicketsSchema.parse(req.body);
      const booking = await this.bookingService.bookTickets(req.user.id, req.params.id, tickets);
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  };

  getMyBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const bookings = await this.bookingService.getMyBookings(req.user.id);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  };

  cancelBooking = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const booking = await this.bookingService.cancelBooking(req.user.id, req.params.id);
      res.status(200).json({ booking });
    } catch (err) {
      next(err);
    }
  };
}
