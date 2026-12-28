import { afterEach, expect, rs, test } from '@rstest/core';
import { act, cleanup, renderHook } from '@testing-library/react';
import {
  PoolSearchProvider,
  usePoolSearchContext,
} from '../src/context/PoolSearchContext';

afterEach(() => {
  cleanup();
  rs.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

const search = () =>
  renderHook(usePoolSearchContext, { wrapper: PoolSearchProvider });

test('malformed saved records are ignored and numeric favorites can be removed', () => {
  localStorage.setItem('pool_favorites', '[1,"1",null,{}]');
  localStorage.setItem('pool_bookings', '[null,{"id":1}]');
  const { result } = search();
  expect(result.current.bookings).toEqual([]);
  expect(result.current.favorites).toEqual(['1']);
  act(() => result.current.toggleFavorite(1));
  expect(result.current.favorites).toEqual([]);
});

test('batched favorites and booking cancellations persist across remounts', () => {
  localStorage.setItem('pool_favorites', '{}');
  localStorage.setItem('pool_bookings', 'broken');
  const { result, unmount } = search();
  const booking = {
    poolId: 1,
    poolName: 'Pool',
    guests: 2,
    timeSlot: 'Morning',
    date: '2027-01-01',
    totalPrice: 'Free',
  };
  act(() => {
    result.current.toggleFavorite(1);
    result.current.toggleFavorite(2);
    result.current.addBooking({ ...booking, id: 'a' });
    result.current.addBooking({ ...booking, id: 'b' });
    result.current.cancelBooking('a');
  });
  unmount();
  const restored = search().result.current;
  expect(restored.favorites).toEqual(['1', '2']);
  expect(restored.bookings).toEqual([{ ...booking, id: 'b' }]);
});

test('blocked storage preserves in-memory favorites', () => {
  const blocked = () => {
    throw new DOMException('Blocked', 'SecurityError');
  };
  rs.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
  rs.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
  rs.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
  const { result } = search();
  act(() => result.current.toggleFavorite(1));
  expect(result.current.favorites).toEqual(['1']);
});
