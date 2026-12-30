import { afterEach, expect, test } from '@rstest/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import VisitGuide from '../src/components/pool/VisitGuide';
import { visitFacts } from '../src/data/visitFacts';

afterEach(cleanup);
function show(fields) {
  const pool = visitFacts({
    id: 'new',
    source: 'PoolFinder',
    name: 'Cove',
    type: 'Indoor',
    state: 'GA',
    address: '10 Oak St',
    features: ['Indoor'],
    activities: [],
    amenities: [],
    ...fields,
  });
  render(
    <MemoryRouter>
      <VisitGuide pool={pool} />
    </MemoryRouter>,
  );
}
test('submitted details take precedence and the gallery handles failed images', () => {
  show({
    id: 'atl-ct',
    images: ['https://example.org/a', 'https://example.org/b'],
    hours: 'Monday 8 am – 5 pm\ntuesday 8 am – 5 pm',
    pricing: '15',
    bookingUrl: 'https://example.org/book',
  });
  expect(screen.getByText('$15')).toBeVisible();
  expect(screen.getAllByText('8 am – 5 pm')).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'Book a visit' })).toHaveAttribute(
    'href',
    'https://example.org/book',
  );
  fireEvent.click(screen.getByLabelText('Next photo'));
  expect(screen.getByRole('img')).toHaveAttribute(
    'src',
    'https://example.org/b',
  );
  fireEvent.error(screen.getByRole('img'));
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByText('Illustrative photo')).toBeVisible();
});
test('missing information stays unknown', () => {
  show({ source: 'OpenStreetMap', type: 'Unverified', features: [] });
  expect(screen.getByText('Hours and admission are unlisted.')).toBeVisible();
  expect(screen.queryByText('Book a visit')).toBeNull();
});
test('official facts display on the pool page', () => {
  show({ source: 'Atlanta Aquatics', id: 'atl-ct' });
  expect(screen.getByText('404-505-3189')).toBeVisible();
  expect(screen.getByText('8 am – 7 pm')).toBeVisible();
});
