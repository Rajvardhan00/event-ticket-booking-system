import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App shell', () => {
  it('renders the application heading and upcoming events route', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /event ticket booking/i })).toBeInTheDocument();
    expect(screen.getByText(/upcoming events/i)).toBeInTheDocument();
  });
});
