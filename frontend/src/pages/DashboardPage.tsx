import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi, eventsApi } from '../api/client';
import { BookingModal } from '../components/BookingModal';
import { useAuth } from '../context/AuthContext';
import { EventItem, EventSearchParams } from '../types/api';
import { formatPaiseAsInr, rupeesToPaise } from '../utils/currency';
import {
  formatLocalDateTime,
  hasEventStarted,
  localDateToUtcEndIso,
  localDateToUtcStartIso
} from '../utils/dateTime';

const CATEGORY_COLORS: Record<string, string> = {
  concert: 'bg-purple-50 text-purple-700 border-purple-200',
  conference: 'bg-sky-50 text-sky-700 border-sky-200',
  sports: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  theatre: 'bg-amber-50 text-amber-700 border-amber-200'
};

export function DashboardPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  const loadUpcoming = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await eventsApi.listUpcoming(token);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load upcoming events');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setConfirmation(null);

    const params: EventSearchParams = {};
    if (name.trim()) params.name = name.trim();
    if (venue.trim()) params.venue = venue.trim();
    if (category.trim()) params.category = category.trim().toLowerCase();
    if (dateFrom) params.dateFrom = localDateToUtcStartIso(dateFrom);
    if (dateTo) params.dateTo = localDateToUtcEndIso(dateTo);

    try {
      if (minPrice.trim() !== '') params.minPricePaise = rupeesToPaise(minPrice);
      if (maxPrice.trim() !== '') params.maxPricePaise = rupeesToPaise(maxPrice);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid price filter');
      return;
    }

    setLoading(true);
    try {
      const res = await eventsApi.searchUpcoming(token, params);
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }

  function handleClearFilters() {
    setName('');
    setVenue('');
    setCategory('');
    setDateFrom('');
    setDateTo('');
    setMinPrice('');
    setMaxPrice('');
    void loadUpcoming();
  }

  async function handleConfirmBooking(eventId: string, tickets: number) {
    if (!token) return;
    const { booking } = await bookingsApi.book(token, eventId, tickets);
    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === eventId ? { ...evt, seatsAvailable: booking.event.seatsAvailable } : evt
      )
    );
    setSelectedEvent(null);
    setConfirmation(
      `Booking confirmed for ${booking.tickets} ticket${booking.tickets > 1 ? 's' : ''} (${formatPaiseAsInr(
        booking.totalPricePaise
      )}).`
    );
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-md sm:p-8">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Upcoming Events</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          Discover live concerts, tech conferences, sports nights, and theatre shows. Filter by
          venue, category, local dates, or budget in INR.
        </p>

        <form
          onSubmit={handleSearch}
          className="mt-6 grid grid-cols-1 gap-3 rounded-xl bg-white/10 p-4 backdrop-blur-xs sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label htmlFor="search-name" className="block text-xs font-medium text-slate-200">
              Event Name
            </label>
            <input
              id="search-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Indie Rock"
              className="mt-1 w-full rounded-lg border border-white/20 bg-white/95 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="search-venue" className="block text-xs font-medium text-slate-200">
              Venue
            </label>
            <input
              id="search-venue"
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="e.g. Mumbai"
              className="mt-1 w-full rounded-lg border border-white/20 bg-white/95 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="search-category" className="block text-xs font-medium text-slate-200">
              Category
            </label>
            <input
              id="search-category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="concert, conference, sports..."
              className="mt-1 w-full rounded-lg border border-white/20 bg-white/95 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="search-min-price" className="block text-xs font-medium text-slate-200">
                Min Price (₹)
              </label>
              <input
                id="search-min-price"
                type="number"
                min={0}
                step="0.01"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="0"
                className="mt-1 w-full rounded-lg border border-white/20 bg-white/95 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="search-max-price" className="block text-xs font-medium text-slate-200">
                Max Price (₹)
              </label>
              <input
                id="search-max-price"
                type="number"
                min={0}
                step="0.01"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="5000"
                className="mt-1 w-full rounded-lg border border-white/20 bg-white/95 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="search-date-from" className="block text-xs font-medium text-slate-200">
              From Date
            </label>
            <input
              id="search-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/20 bg-white/95 px-3 py-2 text-sm text-slate-900 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="search-date-to" className="block text-xs font-medium text-slate-200">
              To Date
            </label>
            <input
              id="search-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/20 bg-white/95 px-3 py-2 text-sm text-slate-900 focus:border-indigo-400 focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-2 sm:col-span-2">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400"
            >
              Search Events
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              className="rounded-lg border border-white/30 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
            >
              Reset
            </button>
          </div>
        </form>
      </section>

      {confirmation && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span>{confirmation}</span>
          <Link to="/bookings" className="font-semibold underline hover:text-emerald-900">
            View My Bookings
          </Link>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading upcoming events...
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No upcoming events match your search criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => {
            const started = hasEventStarted(event.dateTime);
            const soldOut = event.seatsAvailable === 0;
            const disabled = started || soldOut;
            const badgeStyle =
              CATEGORY_COLORS[event.category] ?? 'bg-slate-100 text-slate-700 border-slate-200';

            return (
              <article
                key={event.id}
                data-testid={`event-card-${event.id}`}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${badgeStyle}`}
                    >
                      {event.category}
                    </span>
                    <span className="font-mono text-xs text-slate-400">{event.eventCode}</span>
                  </div>

                  <h3 className="mt-3 text-lg font-bold text-slate-900">{event.name}</h3>
                  <p className="mt-1 text-sm text-slate-600">{event.venue}</p>
                  <p className="mt-2 text-xs font-medium text-slate-500">
                    {formatLocalDateTime(event.dateTime)}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-lg font-bold text-slate-900">
                        {formatPaiseAsInr(event.pricePaise)}
                      </p>
                      <p
                        className={`text-xs font-medium ${
                          soldOut ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {soldOut ? 'Sold out' : `${event.seatsAvailable} seats left`}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => setSelectedEvent(event)}
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      {started ? 'Started' : soldOut ? 'Sold Out' : 'Book'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onConfirm={handleConfirmBooking}
        />
      )}
    </div>
  );
}
