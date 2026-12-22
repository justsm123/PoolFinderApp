import { expect, test } from '@rstest/core';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FilterBar from './src/components/home/FilterBar';

test('quick filters link to the matching search parameters', () => {
  render(
    <MemoryRouter>
      <FilterBar />
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: 'Lap lanes' })).toHaveAttribute(
    'href',
    '/search?feature=Lap+Lanes',
  );
  expect(screen.getByRole('link', { name: 'Free' })).toHaveAttribute(
    'href',
    '/search?pricing=Free',
  );
});
