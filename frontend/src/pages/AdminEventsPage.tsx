import { FormEvent, useCallback, useEffect, useState } from 'react';
import { eventsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { EventItem } from '../types/api';
import { formatPaiseAsInr, paiseToRupeesInput, rupeesToPaise } from '../utils/currency';
import {
  formatLocalDateTime,
  localDateTimeInputToUtcIso,
  utcIsoToLocalDateTimeInput
} from '../utils/dateTime';

export function AdminEventsPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [dateTimeLocal, setDateTimeLocal] = useState('');
  const [priceRupees, setPriceRupees] = useState('');
  const [seatsAvailable, setSeatsAvailable] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [seatAdditions, setSeatAdditions] = useState<Record<string, string>>({});

  const loadEvents = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await eventsApi.listUpcoming(token);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function resetForm() {
    setEditingId(null);
    setEventCode('');
    setName('');
    setVenue('');
    setCategory('');
    setDateTimeLocal('');
    setPriceRupees('');
    setSeatsAvailable('');
  }

  function startEditing(event: EventItem) {
    setError(null);
    setStatusMessage(null);
    setEditingId(event.id);
    setEventCode(event.eventCode);
    setName(event.name);
    setVenue(event.venue);
    setCategory(event.category);
    setDateTimeLocal(utcIsoToLocalDateTimeInput(event.dateTime));
    setPriceRupees(paiseToRupeesInput(event.pricePaise));
    setSeatsAvailable(String(event.seatsAvailable));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const payload = {
        eventCode: eventCode.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category: category.trim().toLowerCase(),
        dateTime: localDateTimeInputToUtcIso(dateTimeLocal),
        pricePaise: rupeesToPaise(priceRupees),
        seatsAvailable: Number(seatsAvailable)
      };

      if (editingId) {
        const { event } = await eventsApi.update(token, editingId, payload);
        setEvents((prev) => prev.map((item) => (item.id === editingId ? event : item)));
        setStatusMessage(`Updated event "${event.name}".`);
        resetForm();
      } else {
        const { event } = await eventsApi.create(token, payload);
        setEvents((prev) => [...prev, event]);
        setStatusMessage(`Created event "${event.name}".`);
        resetForm();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save event');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddSeats(eventId: string) {
    if (!token) return;
    const raw = seatAdditions[eventId] ?? '';
    const seats = Number(raw);
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Seats to add must be a whole number of at least 1');
      return;
    }

    setError(null);
    setStatusMessage(null);
    try {
      const { event } = await eventsApi.addSeats(token, eventId, seats);
      setEvents((prev) => prev.map((item) => (item.id === eventId ? event : item)));
      setSeatAdditions((prev) => ({ ...prev, [eventId]: '' }));
      setStatusMessage(`Added ${seats} seats to "${event.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add seats');
    }
  }

  async function handleDelete(eventId: string) {
    if (!token) return;
    setError(null);
    setStatusMessage(null);
    try {
      await eventsApi.delete(token, eventId);
      setEvents((prev) => prev.filter((item) => item.id !== eventId));
      if (editingId === eventId) {
        resetForm();
      }
      setStatusMessage('Event deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event');
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Admin Event Management</h2>
        <p className="mt-1 text-sm text-slate-600">
          Create, update, delete upcoming events, and manage seat inventory (prices in INR).
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {statusMessage}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">
            {editingId ? 'Edit Event' : 'Create New Event'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-sm font-medium text-slate-500 hover:text-slate-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="admin-event-code" className="block text-sm font-medium text-slate-700">
              Event Code
            </label>
            <input
              id="admin-event-code"
              type="text"
              required
              value={eventCode}
              onChange={(e) => setEventCode(e.target.value)}
              placeholder="CON-MUM-10"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div>
            <label htmlFor="admin-event-name" className="block text-sm font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="admin-event-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Arijit Singh Live"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div>
            <label htmlFor="admin-event-venue" className="block text-sm font-medium text-slate-700">
              Venue
            </label>
            <input
              id="admin-event-venue"
              type="text"
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="DY Patil Stadium, Mumbai"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div>
            <label htmlFor="admin-event-category" className="block text-sm font-medium text-slate-700">
              Category
            </label>
            <input
              id="admin-event-category"
              type="text"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="concert, conference, sports, theatre"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div>
            <label htmlFor="admin-event-datetime" className="block text-sm font-medium text-slate-700">
              Date &amp; Time
            </label>
            <input
              id="admin-event-datetime"
              type="datetime-local"
              required
              value={dateTimeLocal}
              onChange={(e) => setDateTimeLocal(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-event-price" className="block text-sm font-medium text-slate-700">
                Price (₹)
              </label>
              <input
                id="admin-event-price"
                type="number"
                min={0}
                step="0.01"
                required
                value={priceRupees}
                onChange={(e) => setPriceRupees(e.target.value)}
                placeholder="1999"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <div>
              <label htmlFor="admin-event-seats" className="block text-sm font-medium text-slate-700">
                Seats Available
              </label>
              <input
                id="admin-event-seats"
                type="number"
                min={0}
                step={1}
                required
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                placeholder="100"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
          </div>

          <div className="flex items-end sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h3 className="text-lg font-bold text-slate-900">Manage Upcoming Events</h3>
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading events...
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No upcoming events created yet.
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((event) => (
              <article
                key={event.id}
                data-testid={`admin-event-${event.id}`}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:flex-row lg:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-600">
                      {event.eventCode}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs capitalize text-slate-700">
                      {event.category}
                    </span>
                  </div>
                  <h4 className="mt-1 text-base font-bold text-slate-900">{event.name}</h4>
                  <p className="text-sm text-slate-600">
                    {event.venue} · {formatLocalDateTime(event.dateTime)}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {formatPaiseAsInr(event.pricePaise)} · {event.seatsAvailable} seats available
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <label htmlFor={`add-seats-${event.id}`} className="sr-only">
                      Add seats
                    </label>
                    <input
                      id={`add-seats-${event.id}`}
                      type="number"
                      min={1}
                      step={1}
                      placeholder="Seats"
                      value={seatAdditions[event.id] ?? ''}
                      onChange={(e) =>
                        setSeatAdditions((prev) => ({ ...prev, [event.id]: e.target.value }))
                      }
                      className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddSeats(event.id)}
                      className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
                    >
                      Add Seats
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => startEditing(event)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(event.id)}
                    className="rounded-lg border border-rose-300 px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
