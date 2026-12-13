import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { AuthProvider } from './context/AuthContext';

describe('App routing and navigation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated visitors on / to the Sign In screen', () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByRole('heading', { name: /eventbook/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('shows Events and My Bookings for USER and blocks /admin route', async () => {
    localStorage.setItem('eventbook_token', 'user-jwt');
    localStorage.setItem(
      'eventbook_user',
      JSON.stringify({ id: 'u1', name: 'Riya', email: 'riya@example.com', role: 'USER' })
    );

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();
  });

  it('allows ADMIN users to access /admin and shows Admin link', async () => {
    localStorage.setItem('eventbook_token', 'admin-jwt');
    localStorage.setItem(
      'eventbook_user',
      JSON.stringify({ id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' })
    );

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ events: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(
      await screen.findByRole('heading', { name: /admin event management/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^admin$/i })).toBeInTheDocument();
  });
});
