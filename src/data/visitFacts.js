import osm from '../../public/osmFacts.json' with { type: 'json' };
import nycTypes from './nycTypes.json' with { type: 'json' };

const atlanta = {
  'atl-ct': '404-505-3189',
  'atl-mlk': '404-658-1149',
  'atl-rf': '404-624-0772',
  'atl-wp': '404-658-1436',
};

// Enrich snapshot rows before importing them into MySQL.
export function visitFacts(pool) {
  if (pool.source === 'Atlanta Aquatics' && atlanta[pool.id]) {
    return {
      ...pool,
      phone: pool.phone || atlanta[pool.id],
      hours: pool.hours || 'Monday–Friday 8 am – 7 pm',
      description:
        'The city accepts cards, checks and money orders at its indoor pools. Bring a cashless payment method. Swim sessions may vary within building hours.',
    };
  }
  if (pool.source === 'NYC Parks' && nycTypes[pool.id]) {
    const outdoor = pool.features.includes('Outdoor');
    return {
      ...pool,
      kind: nycTypes[pool.id] + ' pool',
      pricing:
        pool.pricing || (outdoor ? 'Free' : 'Recreation center membership'),
      priceDisplay: outdoor ? 'Free' : 'Membership',
      price: outdoor ? 0 : pool.price,
      priceType: outdoor ? 'Free' : 'Membership',
      description: outdoor
        ? 'NYC Parks runs its outdoor pools in summer. The season usually starts in late June and ends just after Labor Day.'
        : 'This indoor pool is part of the NYC Parks recreation center network. Membership is free for people under 25. Swim times vary by program.',
    };
  }
  if (pool.source !== 'OpenStreetMap') return pool;
  const facts = osm[pool.id] || {};
  return {
    ...pool,
    ...facts,
    features: [...new Set([...pool.features, ...(facts.features || [])])],
    address: facts.street
      ? [facts.street, facts.city, pool.state, facts.zip]
          .filter(Boolean)
          .join(', ')
      : pool.address,
    description: '',
    priceDisplay: facts.pricing || facts.access || facts.kind || 'View details',
    ...(facts.pricing === 'Free' && { price: 0, priceType: 'Free' }),
  };
}
