import { NextFunction, Request, Response } from 'express';
import { EventService } from '../services/eventService';
import {
  addSeatsSchema,
  createEventSchema,
  parseSearchEventsQuery,
  updateEventSchema
} from '../validators/eventSchemas';

/**
 * HTTP controller for event management and search endpoints.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  listUpcoming = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events = await this.eventService.listUpcoming();
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  searchUpcoming = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const filters = parseSearchEventsQuery(req.query);
      const events = await this.eventService.searchUpcoming(filters);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  createEvent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createEventSchema.parse(req.body);
      const event = await this.eventService.createEvent(input);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };

  updateEvent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = updateEventSchema.parse(req.body);
      const event = await this.eventService.updateEvent(req.params.id, input);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { seats } = addSeatsSchema.parse(req.body);
      const event = await this.eventService.addSeats(req.params.id, seats);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  deleteEvent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.eventService.deleteEvent(req.params.id);
      res.status(200).json({ message: 'Event deleted' });
    } catch (err) {
      next(err);
    }
  };
}
