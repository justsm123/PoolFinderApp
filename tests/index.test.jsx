import { expect, test, rs } from '@rstest/core';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import Home from '../src/pages/Home';

rs.mock('../src/context/PoolSearchContext', () => ({
  usePoolSearchContext: () => ({
    favorites: [],
    bookings: [],
    searchLocation: () => {},
    applyPreferences: () => {},
  }),
}));

function Destination() {
  const location = useLocation();
  return <output>{location.pathname + location.search}</output>;
}

test('homepage offers categories and submits a location', () => {
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Destination />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: 'Private Rental' })).toHaveAttribute(
    'href',
    '/search?type=Private%20Rental',
  );
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'New York' },
  });
  fireEvent.submit(screen.getByRole('search'));
  expect(screen.getByRole('status')).toHaveTextContent('/search');
});
