import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/bookingController';

export function createBookingRouter(
  bookingController: BookingController,
  authenticate: RequestHandler
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/me', bookingController.getMyBookings);
  router.post('/:id/cancel', bookingController.cancelBooking);

  return router;
}
