import {
  AuthResponse,
  BookingItem,
  CreateEventPayload,
  EventItem,
  EventSearchParams,
  UpdateEventPayload
} from '../types/api';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api';

export class ApiError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {})
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detailMsg = Array.isArray(data.details) && data.details[0]?.message
      ? `${data.error}: ${data.details[0].message}`
      : data.error;
    throw new ApiError(response.status, detailMsg || 'Request failed');
  }

  return data as T;
}

export const authApi = {
  login(email: string, password: string): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: { email, password }
    });
  },
  register(name: string, email: string, password: string): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: { name, email, password }
    });
  }
};

export const eventsApi = {
  listUpcoming(token: string): Promise<{ events: EventItem[] }> {
    return apiRequest<{ events: EventItem[] }>('/events', { token });
  },
  searchUpcoming(token: string, params: EventSearchParams): Promise<{ events: EventItem[] }> {
    const query = new URLSearchParams();
    if (params.name) query.set('name', params.name);
    if (params.venue) query.set('venue', params.venue);
    if (params.category) query.set('category', params.category);
    if (params.dateFrom) query.set('dateFrom', params.dateFrom);
    if (params.dateTo) query.set('dateTo', params.dateTo);
    if (params.minPricePaise !== undefined) query.set('minPricePaise', String(params.minPricePaise));
    if (params.maxPricePaise !== undefined) query.set('maxPricePaise', String(params.maxPricePaise));

    const qs = query.toString();
    return apiRequest<{ events: EventItem[] }>(`/events/search${qs ? `?${qs}` : ''}`, { token });
  },
  create(token: string, payload: CreateEventPayload): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>('/events', {
      method: 'POST',
      token,
      body: payload
    });
  },
  update(token: string, eventId: string, payload: UpdateEventPayload): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>(`/events/${eventId}`, {
      method: 'PUT',
      token,
      body: payload
    });
  },
  delete(token: string, eventId: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>(`/events/${eventId}`, {
      method: 'DELETE',
      token
    });
  },
  addSeats(token: string, eventId: string, seats: number): Promise<{ event: EventItem }> {
    return apiRequest<{ event: EventItem }>(`/events/${eventId}/add-seats`, {
      method: 'POST',
      token,
      body: { seats }
    });
  }
};

export const bookingsApi = {
  book(token: string, eventId: string, tickets: number): Promise<{ booking: BookingItem }> {
    return apiRequest<{ booking: BookingItem }>(`/events/${eventId}/book`, {
      method: 'POST',
      token,
      body: { tickets }
    });
  },
  getMine(token: string): Promise<{ bookings: BookingItem[] }> {
    return apiRequest<{ bookings: BookingItem[] }>('/bookings/me', { token });
  },
  cancel(token: string, bookingId: string): Promise<{ booking: BookingItem }> {
    return apiRequest<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`, {
      method: 'POST',
      token
    });
  }
};
