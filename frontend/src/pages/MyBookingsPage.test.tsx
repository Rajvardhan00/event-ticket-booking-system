import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { MyBookingsPage } from './MyBookingsPage';

const futureIso = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

const mockBookings = [
  {
    id: 'bk-upcoming',
    userId: 'u1',
    eventId: 'e1',
    tickets: 2,
    totalPricePaise: 300000,
    bookedAt: new Date().toISOString(),
    status: 'CONFIRMED',
    cancelledAt: null,
    event: {
      id: 'e1',
      eventCode: 'CON-01',
      name: 'Upcoming Concert',
      venue: 'Jio Garden',
      category: 'concert',
      dateTime: futureIso,
      pricePaise: 150000,
      seatsAvailable: 10
    }
  },
  {
    id: 'bk-started',
    userId: 'u1',
    eventId: 'e2',
    tickets: 1,
    totalPricePaise: 50000,
    bookedAt: new Date().toISOString(),
    status: 'CONFIRMED',
    cancelledAt: null,
    event: {
      id: 'e2',
      eventCode: 'SPR-01',
      name: 'Already Started Match',
      venue: 'Stadium',
      category: 'sports',
      dateTime: pastIso,
      pricePaise: 50000,
      seatsAvailable: 5
    }
  },
  {
    id: 'bk-cancelled',
    userId: 'u1',
    eventId: 'e3',
    tickets: 3,
    totalPricePaise: 150000,
    bookedAt: new Date().toISOString(),
    status: 'CANCELLED',
    cancelledAt: new Date().toISOString(),
    event: {
      id: 'e3',
      eventCode: 'THE-01',
      name: 'Cancelled Play',
      venue: 'NCPA',
      category: 'theatre',
      dateTime: futureIso,
      pricePaise: 50000,
      seatsAvailable: 20
    }
  }
];

describe('MyBookingsPage', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('eventbook_token', 'user-jwt');
    localStorage.setItem(
      'eventbook_user',
      JSON.stringify({ id: 'u1', name: 'Riya', email: 'riya@example.com', role: 'USER' })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows Cancel button only for confirmed upcoming bookings and cancels on click', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: mockBookings }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            booking: {
              ...mockBookings[0],
              status: 'CANCELLED',
              cancelledAt: new Date().toISOString()
            }
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <MyBookingsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Upcoming Concert')).toBeInTheDocument();
    expect(screen.getByText('₹3,000.00')).toBeInTheDocument();

    const upcomingCard = screen.getByTestId('booking-card-bk-upcoming');
    const startedCard = screen.getByTestId('booking-card-bk-started');
    const cancelledCard = screen.getByTestId('booking-card-bk-cancelled');

    const cancelBtn = within(upcomingCard).getByRole('button', { name: /cancel/i });
    expect(cancelBtn).toBeEnabled();
    expect(within(startedCard).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(within(cancelledCard).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();

    await user.click(cancelBtn);

    expect(await within(upcomingCard).findByText(/cancelled/i)).toBeInTheDocument();
    expect(within(upcomingCard).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/bookings/bk-upcoming/cancel',
      expect.objectContaining({ method: 'POST' })
    );
  });
});
