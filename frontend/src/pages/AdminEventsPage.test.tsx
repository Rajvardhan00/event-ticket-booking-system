import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { localDateTimeInputToUtcIso } from '../utils/dateTime';
import { AdminEventsPage } from './AdminEventsPage';

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

const initialEvent = {
  id: 'evt-1',
  eventCode: 'CON-01',
  name: 'Jazz Evening',
  venue: 'NCPA, Mumbai',
  category: 'concert',
  dateTime: futureIso,
  pricePaise: 120000,
  seatsAvailable: 40
};

describe('AdminEventsPage', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('eventbook_token', 'admin-jwt');
    localStorage.setItem(
      'eventbook_user',
      JSON.stringify({ id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates an event converting rupees to paise and local datetime to UTC ISO', async () => {
    const createdEvent = {
      id: 'evt-2',
      eventCode: 'CONF-99',
      name: 'Node Summit',
      venue: 'Bengaluru',
      category: 'conference',
      dateTime: localDateTimeInputToUtcIso('2026-12-28T18:30'),
      pricePaise: 249900,
      seatsAvailable: 150
    };

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [initialEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ event: createdEvent }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' }
        })
      );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <AdminEventsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByText('Jazz Evening');

    await user.type(screen.getByLabelText(/event code/i), 'CONF-99');
    await user.type(screen.getByLabelText(/event name/i), 'Node Summit');
    await user.type(screen.getByLabelText(/venue/i), 'Bengaluru');
    await user.type(screen.getByLabelText(/category/i), 'Conference');
    await user.type(screen.getByLabelText(/date & time/i), '2026-12-28T18:30');
    await user.type(screen.getByLabelText(/price \(₹\)/i), '2499');
    await user.type(screen.getByLabelText(/seats available/i), '150');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByText('Node Summit')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          eventCode: 'CONF-99',
          name: 'Node Summit',
          venue: 'Bengaluru',
          category: 'conference',
          dateTime: localDateTimeInputToUtcIso('2026-12-28T18:30'),
          pricePaise: 249900,
          seatsAvailable: 150
        })
      })
    );
  });

  it('supports adding seats, editing an event, and displaying delete conflict errors', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ events: [initialEvent] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ event: { ...initialEvent, seatsAvailable: 65 } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ event: { ...initialEvent, name: 'Jazz Evening Updated', seatsAvailable: 65 } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Cannot delete an event with existing bookings' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' }
        })
      );

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <AdminEventsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    const row = await screen.findByTestId('admin-event-evt-1');
    const seatsInput = within(row).getByLabelText(/add seats/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '25');
    await user.click(within(row).getByRole('button', { name: /add seats/i }));

    expect(await within(row).findByText(/65 seats/i)).toBeInTheDocument();

    await user.click(within(row).getByRole('button', { name: /edit/i }));
    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Jazz Evening Updated');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText('Jazz Evening Updated')).toBeInTheDocument();

    await user.click(within(screen.getByTestId('admin-event-evt-1')).getByRole('button', { name: /delete/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Cannot delete an event with existing bookings'
      );
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
