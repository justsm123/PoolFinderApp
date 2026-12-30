import states from './states.json';
export const POOL_TYPES = [
  'Public',
  'Private Rental',
  'Hotel',
  'Community',
  'Athletic Club',
  'Indoor',
  'Outdoor',
  'Lap',
];
export const FEATURES = [
  'Indoor',
  'Outdoor',
  'Heated',
  'Saltwater',
  'Lap Lanes',
  'Diving Board',
  'Kiddie Pool',
  'Accessibility',
];
export const ACTIVITIES = [
  'Swim Lessons',
  'Lifeguards',
  'Water Aerobics',
  'Competitive Swimming',
];
export const AMENITIES_LIST = [
  'Showers',
  'Lockers',
  'Parking',
  'Wi-Fi',
  'Lifeguards',
  'Wheelchair Access',
  'Snack Bar',
  'Pro Shop',
];
export const PRICING_TYPES = [
  'Free',
  'Daily Pass',
  'Membership',
  'Hourly Rental',
];

export const getFeaturedPools = () =>
  ['GA', 'NY', 'CA', 'CO', 'IL', 'TX']
    .map((code) =>
      pools.find(
        (pool) =>
          pool.state === code &&
          !pool.example &&
          /aquatic center|natatorium|astoria pool|municipal pool/i.test(
            pool.name,
          ),
      ),
    )
    .filter(Boolean);

export let pools = [];
export let regionCounts = [];
export function setDirectory(rows) {
  pools = rows;
  regionCounts = Object.entries(states)
    .map(([code, name]) => ({
      code,
      name,
      count: pools.filter((p) => p.state === code && !p.example).length,
    }))
    .filter((region) => region.count > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}
const normalize = (value) =>
  value
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function findPools(value) {
  const q = normalize(value);
  if (!q) return pools;
  const region = regionCounts.find(
    ({ code, name }) => q === code.toLowerCase() || q === name.toLowerCase(),
  );
  if (region)
    return pools.filter((pool) => pool.state === region.code && !pool.example);
  if (q === 'nyc' || q === 'new york city')
    return pools.filter(
      (p) =>
        p.source === 'NYC Parks' ||
        (p.state === 'NY' &&
          ['New York', 'Bronx', 'Brooklyn', 'Staten Island', 'Queens'].includes(
            p.city,
          )),
    );
  const terms = q.split(' ');
  const last = terms.at(-1);
  const code =
    terms.length > 1 && Object.hasOwn(states, last.toUpperCase())
      ? terms.pop().toUpperCase()
      : null;
  return pools.filter((pool) => {
    if (code && pool.state !== code) return false;
    const text = normalize(
      pool.name + ' ' + pool.address + ' ' + (states[pool.state] ?? ''),
    );
    return terms.every((term) => text.includes(term));
  });
}

export const getPoolById = (id) =>
  pools.find((p) => String(p.id) === String(id));

export const filterPools = ({
  query = '',
  types = [],
  features = [],
  activities = [],
  amenities = [],
  pricingTypes = [],
  openNow = false,
  sortBy = 'distance',
}) => {
  let results = [...pools];

  if (query.trim()) {
    const q = query.toLowerCase();
    results = results.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q),
    );
  }

  if (types.length > 0) {
    results = results.filter((p) => types.includes(p.type));
  }

  if (features.length > 0) {
    results = results.filter((p) =>
      features.every((f) => p.features.includes(f)),
    );
  }

  if (activities.length > 0) {
    results = results.filter((p) =>
      activities.every((a) => p.activities.includes(a)),
    );
  }

  if (amenities.length > 0) {
    results = results.filter((p) =>
      amenities.every((a) => p.amenities.includes(a)),
    );
  }

  if (pricingTypes.length > 0) {
    results = results.filter((p) => pricingTypes.includes(p.priceType));
  }

  if (openNow) {
    results = results.filter((p) => p.isOpenNow);
  }

  switch (sortBy) {
    case 'rating':
      results.sort((a, b) => b.rating - a.rating);
      break;
    case 'price_asc':
      results.sort((a, b) => a.price - b.price);
      break;
    case 'price_desc':
      results.sort((a, b) => b.price - a.price);
      break;
    case 'distance':
    default:
      results.sort((a, b) => a.distance - b.distance);
      break;
  }

  return results;
};

export const hasCoordinates = (pool) =>
  Number.isFinite(pool?.lat) &&
  Number.isFinite(pool?.lng) &&
  Math.abs(pool.lat) <= 90 &&
  Math.abs(pool.lng) <= 180;
