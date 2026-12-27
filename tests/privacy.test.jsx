import postalCenters from '../src/data/postalCenters.json';
import { haversineDistance } from '../src/utils/distance';
import { expect, test, rs } from '@rstest/core';
import { renderHook, act } from '@testing-library/react';
import {
  PoolSearchProvider,
  usePoolSearchContext,
} from '../src/context/PoolSearchContext';
import { pools, regionCounts, findPools, getPoolById } from '../src/data/pools';

test('local directory searches and nearby sorting never fetch or persist coordinates', () => {
  const network = rs
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new Error('Unexpected network request'));
  const write = rs.spyOn(Storage.prototype, 'setItem');
  try {
    const { result } = renderHook(() => usePoolSearchContext(), {
      wrapper: PoolSearchProvider,
    });
    expect(new Set(pools.map((p) => String(p.id))).size).toBe(pools.length);
    act(() => result.current.searchLocation('NYC'));
    expect(
      result.current.results.filter((p) => p.source === 'NYC Parks'),
    ).toHaveLength(91);
    act(() => result.current.searchLocation('Atlanta'));
    expect(
      result.current.results.filter((p) => p.source === 'Atlanta Aquatics'),
    ).toHaveLength(4);
    act(() => result.current.searchLocation('30312'));
    expect(result.current.results.some((p) => p.id === 'atl-mlk')).toBe(true);
    expect(result.current.results.every((p) => p.distance <= 25)).toBe(true);
    act(() => result.current.searchCoordinates(33.756623, -84.376656));
    expect(result.current.results[0].id).toBe('atl-mlk');
    expect(result.current.results[0].distance).toBe(0);
    expect(network).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  } finally {
    network.mockRestore();
    write.mockRestore();
  }
});

test('all 50 states and DC have non-demo listings searchable by code and name', () => {
  const continentalAndIslandStates = regionCounts.filter(
    (r) => !['VI', 'PR', 'DC'].includes(r.code),
  );
  expect(continentalAndIslandStates).toHaveLength(50);
  expect(regionCounts.some((r) => r.code === 'DC')).toBe(true);
  for (const { name, code, count } of regionCounts) {
    expect(count).toBeGreaterThan(0);
    const results = findPools(name);
    expect(results.filter((p) => !p.example)).toHaveLength(count);
    expect(results.every((p) => p.state === code)).toBe(true);
    expect(findPools(code).length).toBe(results.length);
    expect(getPoolById(results[0].id)).toBe(results[0]);
  }
  expect(findPools('Austin, TX').some((p) => !p.example)).toBe(true);
  expect(
    pools.every(
      (p) =>
        Number.isFinite(p.lat) &&
        Number.isFinite(p.lng) &&
        Math.abs(p.lat) <= 90 &&
        Math.abs(p.lng) <= 180,
    ),
  ).toBe(true);
});

test('ZIP search checks the 25-mile limit before rounding distances', () => {
  const { result } = renderHook(usePoolSearchContext, {
    wrapper: PoolSearchProvider,
  });
  for (const zip of ['10001', '30312']) {
    act(() => result.current.searchLocation(zip));
    const expected = pools.filter(
      (pool) =>
        haversineDistance(...postalCenters[zip], pool.lat, pool.lng) <= 25,
    );
    const ids = (rows) => rows.map((pool) => String(pool.id)).sort();
    expect(ids(result.current.results)).toEqual(ids(expected));
  }
});
