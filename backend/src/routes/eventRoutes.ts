import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/bookingController';
import { EventController } from '../controllers/eventController';

export function createEventRouter(
  eventController: EventController,
  bookingController: BookingController,
  authenticate: RequestHandler,
  requireAdmin: RequestHandler
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', eventController.listUpcoming);
  router.get('/search', eventController.searchUpcoming);
  router.post('/', requireAdmin, eventController.createEvent);
  router.put('/:id', requireAdmin, eventController.updateEvent);
  router.delete('/:id', requireAdmin, eventController.deleteEvent);
  router.post('/:id/add-seats', requireAdmin, eventController.addSeats);
  router.post('/:id/book', bookingController.bookForEvent);

  return router;
}
