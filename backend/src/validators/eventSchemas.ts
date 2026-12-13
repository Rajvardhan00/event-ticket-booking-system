import { z } from 'zod';
import { BadRequestError } from '../utils/errors';
import { parseUtcDateTime, parseUtcRangeBound } from '../utils/dateUtc';

export const createEventSchema = z
  .object({
    eventCode: z.string().trim().min(1, 'Event code is required').max(64),
    name: z.string().trim().min(1, 'Event name is required').max(200),
    venue: z.string().trim().min(1, 'Venue is required').max(200),
    category: z.string().trim().toLowerCase().min(1, 'Category is required').max(64),
    dateTime: z.string().trim().min(1, 'Date and time are required'),
    pricePaise: z.number().int('Ticket price must be integer paise').min(0, 'Price cannot be negative'),
    seatsAvailable: z.number().int('Seats available must be a whole number').min(0, 'Seats cannot be negative')
  })
  .strict();

export const updateEventSchema = z
  .object({
    eventCode: z.string().trim().min(1).max(64).optional(),
    name: z.string().trim().min(1).max(200).optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    category: z.string().trim().toLowerCase().min(1).max(64).optional(),
    dateTime: z.string().trim().min(1).optional(),
    pricePaise: z.number().int('Ticket price must be integer paise').min(0).optional(),
    seatsAvailable: z.number().int('Seats available must be a whole number').min(0).optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update'
  });

export const addSeatsSchema = z
  .object({
    seats: z.number().int('Seats must be a whole number').min(1, 'Seats to add must be at least 1')
  })
  .strict();

export interface SearchEventsFilters {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: Date;
  dateTo?: Date;
  minPricePaise?: number;
  maxPricePaise?: number;
}

const rawSearchQuerySchema = z.object({
  q: z.string().trim().optional(),
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
  minPricePaise: z.string().trim().optional(),
  maxPricePaise: z.string().trim().optional()
});

function parseOptionalNonNegInt(raw: string | undefined, label: string): number | undefined {
  if (raw === undefined || raw === '') {
    return undefined;
  }
  if (!/^\d+$/.test(raw)) {
    throw new BadRequestError(`${label} must be a non-negative integer`);
  }
  return Number(raw);
}

/**
 * Validates and normalizes search query parameters into strongly typed filters.
 */
export function parseSearchEventsQuery(query: unknown): SearchEventsFilters {
  const parsed = rawSearchQuerySchema.parse(query);
  const nameFilter = parsed.name || parsed.q || undefined;
  const venue = parsed.venue || undefined;
  const category = parsed.category ? parsed.category.trim().toLowerCase() : undefined;
  const dateFrom = parsed.dateFrom ? parseUtcRangeBound(parsed.dateFrom, 'start') : undefined;
  const dateTo = parsed.dateTo ? parseUtcRangeBound(parsed.dateTo, 'end') : undefined;
  const minPricePaise = parseOptionalNonNegInt(parsed.minPricePaise, 'minPricePaise');
  const maxPricePaise = parseOptionalNonNegInt(parsed.maxPricePaise, 'maxPricePaise');

  if (dateFrom && dateTo && dateFrom > dateTo) {
    throw new BadRequestError('dateFrom cannot be after dateTo');
  }
  if (minPricePaise !== undefined && maxPricePaise !== undefined && minPricePaise > maxPricePaise) {
    throw new BadRequestError('minPricePaise cannot be greater than maxPricePaise');
  }

  return {
    name: nameFilter,
    venue,
    category: category || undefined,
    dateFrom,
    dateTo,
    minPricePaise,
    maxPricePaise
  };
}

export function parseEventDateOrThrow(rawDateTime: string): Date {
  return parseUtcDateTime(rawDateTime);
}

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
