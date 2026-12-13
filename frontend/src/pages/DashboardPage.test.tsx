import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { localDateToUtcEndIso, localDateToUtcStartIso } from '../utils/dateTime';
import { DashboardPage } from './DashboardPage';

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

const sampleEvents = [
  {
    id: 'evt-1',
    eventCode: 'CON-01',
    name: 'Indie Rock Night',
    venue: 'Jio Garden, Mumbai',
    category: 'concert',
    dateTime: futureIso,
    pricePaise: 150000,
    seatsAvailable: 10
  },
  {
    id: 'evt-2',
    eventCode: 'THE-02',
    name: 'Sold Out Play',
    venue: 'NCPA, Mumbai',
    category: 'theatre',
    dateTime: futureIso,
    pricePaise: 80000,
    seatsAvailable: 0
  },
  {
    id: 'evt-3',
    eventCode: 'SPR-03',
    name: 'Started Match',
    venue: 'Wankhede',
    category: 'sports',
    dateTime: pastIso,
    pricePaise: 50000,
    seatsAvailable: 25
  }
];

function seedLoggedInUser() {
  localStorage.setItem('eventbook_token', 'user-jwt');
  localStorage.setItem(
    'eventbook_user',
    JSON.stringify({ id: 'u1', name: 'Riya', email: 'riya@example.com', role: 'USER' })
  );
}

describe('DashboardPage', () => {
  beforeEach(() => {
    localStorage.clear();
    seedLoggedInUser();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads upcoming events, displays INR prices, and disables Book button for sold out or started events', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ events: sampleEvents }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    render(
      <AuthProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.getByText('₹1,500.00')).toBeInTheDocument();

    const availableCard = screen.getByTestId('event-card-evt-1');
    const soldOutCard = screen.getByTestId('event-card-evt-2');
    const startedCard = screen.getByTestId('event-card-evt-3');

    expect(within(availableCard).getByRole('button', { name: /book/i })).toBeEnabled();
    expect(within(soldOutCard).getByRole('button', { name: /sold out|book/i })).toBeDisabled();
    expect(within(startedCard).getByRole('button', { name: /started|book/i })).toBeDisabled();
  });

  it('converts rupee price filters and local date filters to paise and UTC bounds when searching', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: sampleEvents }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByText('Indie Rock Night');

    await user.type(screen.getByLabelText(/event name/i), 'Indie');
    await user.type(screen.getByLabelText(/venue/i), 'Mumbai');
    await user.type(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/from date/i), '2026-12-20');
    await user.type(screen.getByLabelText(/to date/i), '2026-12-22');
    await user.type(screen.getByLabelText(/min price/i), '500');
    await user.type(screen.getByLabelText(/max price/i), '2000');

    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const searchUrl = String(fetchMock.mock.calls[1][0]);
    const qs = new URLSearchParams(searchUrl.split('?')[1]);
    expect(qs.get('name')).toBe('Indie');
    expect(qs.get('venue')).toBe('Mumbai');
    expect(qs.get('category')).toBe('concert');
    expect(qs.get('dateFrom')).toBe(localDateToUtcStartIso('2026-12-20'));
    expect(qs.get('dateTo')).toBe(localDateToUtcEndIso('2026-12-22'));
    expect(qs.get('minPricePaise')).toBe('50000');
    expect(qs.get('maxPricePaise')).toBe('200000');
  });

  it('opens booking modal, lets user pick ticket quantity, submits booking, and updates seats', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [sampleEvents[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            booking: {
              id: 'bk-1',
              userId: 'u1',
              eventId: 'evt-1',
              tickets: 2,
              totalPricePaise: 300000,
              bookedAt: new Date().toISOString(),
              status: 'CONFIRMED',
              cancelledAt: null,
              event: { ...sampleEvents[0], seatsAvailable: 8 }
            }
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </AuthProvider>
    );

    const card = await screen.findByTestId('event-card-evt-1');
    await user.click(within(card).getByRole('button', { name: /book/i }));

    const ticketsInput = await screen.findByLabelText(/number of tickets/i);
    await user.clear(ticketsInput);
    await user.type(ticketsInput, '2');

    expect(screen.getByText(/₹3,000\.00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(within(screen.getByTestId('event-card-evt-1')).getByText(/8 seats left/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events/evt-1/book',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ tickets: 2 })
      })
    );
  });
});
