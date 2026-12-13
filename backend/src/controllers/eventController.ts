import { EventService } from '../services/eventService';
import { asyncHandler } from '../utils/asyncHandler';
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

  listUpcoming = asyncHandler(async (_req, res) => {
    const events = await this.eventService.listUpcoming();
    res.status(200).json({ events });
  });

  searchUpcoming = asyncHandler(async (req, res) => {
    const filters = parseSearchEventsQuery(req.query);
    const events = await this.eventService.searchUpcoming(filters);
    res.status(200).json({ events });
  });

  createEvent = asyncHandler(async (req, res) => {
    const input = createEventSchema.parse(req.body);
    const event = await this.eventService.createEvent(input);
    res.status(201).json({ event });
  });

  updateEvent = asyncHandler(async (req, res) => {
    const input = updateEventSchema.parse(req.body);
    const event = await this.eventService.updateEvent(req.params.id, input);
    res.status(200).json({ event });
  });

  addSeats = asyncHandler(async (req, res) => {
    const { seats } = addSeatsSchema.parse(req.body);
    const event = await this.eventService.addSeats(req.params.id, seats);
    res.status(200).json({ event });
  });

  deleteEvent = asyncHandler(async (req, res) => {
    await this.eventService.deleteEvent(req.params.id);
    res.status(200).json({ message: 'Event deleted' });
  });
}
