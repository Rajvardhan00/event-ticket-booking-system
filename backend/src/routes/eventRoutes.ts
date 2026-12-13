import { RequestHandler, Router } from 'express';
import { EventController } from '../controllers/eventController';

export function createEventRouter(
  eventController: EventController,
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

  return router;
}
