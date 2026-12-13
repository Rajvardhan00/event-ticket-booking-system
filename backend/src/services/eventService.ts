import { Event } from '@prisma/client';
import { EventRepository, UpdateEventRecord } from '../repositories/eventRepository';
import { Clock } from '../utils/clock';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors';
import {
  CreateEventInput,
  SearchEventsFilters,
  UpdateEventInput,
  parseEventDateOrThrow
} from '../validators/eventSchemas';

/**
 * Business logic for creating, listing, searching, updating, and deleting events.
 */
export class EventService {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly clock: Clock
  ) {}

  listUpcoming(): Promise<Event[]> {
    return this.eventRepository.findUpcoming(this.clock.now());
  }

  searchUpcoming(filters: SearchEventsFilters): Promise<Event[]> {
    return this.eventRepository.searchUpcoming(this.clock.now(), filters);
  }

  async createEvent(input: CreateEventInput): Promise<Event> {
    const dateTime = parseEventDateOrThrow(input.dateTime);
    if (dateTime <= this.clock.now()) {
      throw new BadRequestError('Event date and time must be in the future');
    }

    const existing = await this.eventRepository.findByEventCode(input.eventCode);
    if (existing) {
      throw new ConflictError(`Event code "${input.eventCode}" already exists`);
    }

    return this.eventRepository.create({
      eventCode: input.eventCode,
      name: input.name,
      venue: input.venue,
      category: input.category,
      dateTime,
      pricePaise: input.pricePaise,
      seatsAvailable: input.seatsAvailable
    });
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const updateData: UpdateEventRecord = {};
    if (input.eventCode !== undefined) {
      const codeOwner = await this.eventRepository.findByEventCode(input.eventCode);
      if (codeOwner && codeOwner.id !== id) {
        throw new ConflictError(`Event code "${input.eventCode}" already exists`);
      }
      updateData.eventCode = input.eventCode;
    }

    if (input.dateTime !== undefined) {
      const parsedDate = parseEventDateOrThrow(input.dateTime);
      if (parsedDate <= this.clock.now()) {
        throw new BadRequestError('Event date and time must be in the future');
      }
      updateData.dateTime = parsedDate;
    }

    if (input.name !== undefined) updateData.name = input.name;
    if (input.venue !== undefined) updateData.venue = input.venue;
    if (input.category !== undefined) updateData.category = input.category;
    if (input.pricePaise !== undefined) updateData.pricePaise = input.pricePaise;
    if (input.seatsAvailable !== undefined) updateData.seatsAvailable = input.seatsAvailable;

    return this.eventRepository.update(id, updateData);
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    if (existing.dateTime <= this.clock.now()) {
      throw new ConflictError('Cannot add seats to an event that has already started');
    }

    return this.eventRepository.incrementSeats(id, seats);
  }

  async deleteEvent(id: string): Promise<void> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const bookingCount = await this.eventRepository.countBookingsForEvent(id);
    if (bookingCount > 0) {
      throw new ConflictError('Cannot delete an event with existing bookings');
    }

    await this.eventRepository.deleteById(id);
  }
}
