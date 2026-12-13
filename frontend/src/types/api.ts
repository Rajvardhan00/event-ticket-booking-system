export type Role = 'USER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  pricePaise: number;
  seatsAvailable: number;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPricePaise: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
  event: EventItem;
}

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPricePaise?: number;
  maxPricePaise?: number;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  pricePaise: number;
  seatsAvailable: number;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;
