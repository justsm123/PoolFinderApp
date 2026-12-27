import { afterEach, expect, rs, test } from '@rstest/core';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import HeroSearch from '../src/components/home/HeroSearch';
import { PoolSearchProvider } from '../src/context/PoolSearchContext';
import { findPools } from '../src/data/pools';

afterEach(() => {
  cleanup();
  rs.unstubAllGlobals();
});

test('city and state searches accept a comma without a space', () => {
  for (const city of ['Austin, TX', 'Atlanta, GA', 'San Diego, CA']) {
    const ids = (query) => findPools(query).map((pool) => pool.id);
    expect(ids(city).length).toBeGreaterThan(0);
    expect(ids(city.replace(', ', ','))).toEqual(ids(city));
  }
});

test('reopening the location dialog ignores canceled requests', async () => {
  const requests = [];
  rs.stubGlobal('navigator', {
    geolocation: {
      getCurrentPosition: (success, error) => requests.push({ success, error }),
    },
  });
  render(
    <MemoryRouter>
      <PoolSearchProvider>
        <Routes>
          <Route path="/" element={<HeroSearch />} />
          <Route path="/search" element={<p>Nearby results</p>} />
        </Routes>
      </PoolSearchProvider>
    </MemoryRouter>,
  );
  const dialog = document.querySelector('dialog');
  const start = () => {
    dialog.open = true;
    fireEvent.click(screen.getByText('Sort by distance here'));
  };
  start();
  dialog.open = false;
  fireEvent(dialog, new Event('close'));
  start();
  const position = { coords: { latitude: 33, longitude: -84 } };
  await act(async () => requests[0].success(position));
  expect(screen.queryByText('Nearby results')).toBeNull();
  await act(async () => requests[1].success(position));
  expect(screen.getByText('Nearby results')).toBeInTheDocument();
});
