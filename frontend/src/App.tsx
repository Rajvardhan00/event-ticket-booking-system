import { Route, Routes } from 'react-router-dom';

function EventsPlaceholder() {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Upcoming Events</h2>
      <p className="mt-2 text-sm text-slate-600">
        Discover live experiences, check seat availability, and book tickets.
      </p>
    </section>
  );
}

/**
 * Root application shell configuring top-level SPA routes.
 */
export function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Event Ticket Booking
          </h1>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Routes>
          <Route path="/" element={<EventsPlaceholder />} />
        </Routes>
      </main>
    </div>
  );
}
