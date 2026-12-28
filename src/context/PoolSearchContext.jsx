import { useAccount } from './Account';
import { readList, writeStorage } from '../utils/storage';
import postalCenters from '../data/postalCenters.json';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { pools as directory, findPools, hasCoordinates } from '../data/pools';
import { haversineDistance } from '../utils/distance';

const PoolSearchContext = createContext(null);

const isId = (id) => typeof id === 'string' || Number.isFinite(id);
function isBooking(entry) {
  return (
    isId(entry?.id) &&
    isId(entry.poolId) &&
    Number.isInteger(entry.guests) &&
    ['poolName', 'date', 'timeSlot', 'totalPrice'].every(
      (key) => typeof entry[key] === 'string',
    ) &&
    [entry.poolAddress, entry.poolGradient].every(
      (value) => value == null || typeof value === 'string',
    )
  );
}

function useStoredList(key, initialize) {
  const [items, setItems] = useState(() => initialize(readList(key)));
  const latest = useRef(items);
  const [failed, setFailed] = useState(false);
  function update(transform) {
    const next = transform(latest.current);
    latest.current = next;
    setItems(next);
    setFailed(!writeStorage('localStorage', key, JSON.stringify(next)));
  }
  return [items, update, failed];
}

function nearby(lat, lng, label) {
  const matches = [];
  for (const pool of directory) {
    if (!hasCoordinates(pool)) {
      if (label === 'My Location' || pool.zip?.slice(0, 5) === label)
        matches.push(pool);
      continue;
    }
    const distance = haversineDistance(lat, lng, pool.lat, pool.lng);
    if (label !== 'My Location' && distance > 25) continue;
    matches.push({ ...pool, distance: Number(distance.toFixed(1)) });
  }
  return matches;
}

const defaultFilters = {
  query: '',
  types: [],
  features: [],
  activities: [],
  amenities: [],
  pricingTypes: [],
  openNow: false,
  sortBy: 'directory',
};

export const PoolSearchProvider = ({ children }) => {
  const { user } = useAccount();
  const suffix = user ? '_' + user.id : '';
  const [pools, setPools] = useState(directory);
  const [searchName, setSearchName] = useState('All pools');
  const [filters, setFilters] = useState(() => ({
    ...defaultFilters,
    ...user?.preferences,
  }));

  const [favorites, setFavorites, favoritesFailed] = useStoredList(
    'pool_favorites' + suffix,
    (items) => [...new Set(items.filter(isId).map(String))],
  );
  const [bookings, setBookings, bookingsFailed] = useStoredList(
    'pool_bookings' + suffix,
    (items) => items.filter(isBooking),
  );

  function toggleFavorite(poolId) {
    const id = String(poolId);
    setFavorites((items) =>
      items.includes(id) ? items.filter((item) => item !== id) : [...items, id],
    );
  }

  function addBooking(details) {
    setBookings((items) => [details, ...items]);
  }

  function cancelBooking(id) {
    setBookings((items) => items.filter((booking) => booking.id !== id));
  }

  // Retain only rounded distances for this view. Never store or transmit the origin.
  const searchCoordinates = useCallback((lat, lng, label = 'My Location') => {
    setSearchName(label);
    setPools(nearby(lat, lng, label));
    setFilters((prev) => ({ ...prev, sortBy: 'distance' }));
  }, []);

  const searchLocation = useCallback(
    (value = '') => {
      const query = value.trim();
      if (/^\d{5}$/.test(query) && postalCenters[query]) {
        searchCoordinates(...postalCenters[query], query);
        return;
      }
      setSearchName(query || 'All pools');
      setPools(findPools(query));
      setFilters((prev) =>
        prev.sortBy === 'distance' ? { ...prev, sortBy: 'directory' } : prev,
      );
    },
    [searchCoordinates],
  );

  useEffect(() => {
    function refresh() {
      if (searchName === 'My Location') {
        // Preserve only distances that still apply, without retaining the user's origin.
        setPools((previous) => {
          const old = new Map(previous.map((pool) => [pool.id, pool]));
          return directory.map((pool) => {
            const match = old.get(pool.id);
            const unchanged =
              match && match.lat === pool.lat && match.lng === pool.lng;
            return { ...pool, distance: unchanged ? match.distance : null };
          });
        });
      } else if (Object.hasOwn(postalCenters, searchName)) {
        const [lat, lng] = postalCenters[searchName];
        setPools(nearby(lat, lng, searchName));
      } else {
        setPools(findPools(searchName === 'All pools' ? '' : searchName));
      }
    }
    window.addEventListener('directory-updated', refresh);
    return () => window.removeEventListener('directory-updated', refresh);
  }, [searchName]);

  const fetchPoolById = useCallback(
    (id) =>
      pools.find((p) => String(p.id) === String(id)) ??
      directory.find((p) => String(p.id) === String(id)),
    [pools],
  );

  // Apply filters and sorting on client-side
  const results = useMemo(() => {
    let list = [...pools];

    // Filter by name/description text
    if (filters.query.trim()) {
      const q = filters.query.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q) ||
          p.type.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q),
      );
    }

    // Filter by types
    if (filters.types.length > 0) {
      list = list.filter((p) => filters.types.includes(p.type));
    }

    // Filter by features
    if (filters.features.length > 0) {
      list = list.filter((p) =>
        filters.features.every((f) => p.features.includes(f)),
      );
    }

    // Filter by activities
    if (filters.activities.length > 0) {
      list = list.filter((p) =>
        filters.activities.every((a) => p.activities.includes(a)),
      );
    }

    // Filter by amenities
    if (filters.amenities.length > 0) {
      list = list.filter((p) =>
        filters.amenities.every((a) => p.amenities.includes(a)),
      );
    }

    // Filter by pricing types
    if (filters.pricingTypes.length > 0) {
      list = list.filter((p) => filters.pricingTypes.includes(p.priceType));
    }

    // Filter by open state
    if (filters.openNow) {
      list = list.filter((p) => p.isOpenNow);
    }

    // Sort list
    switch (filters.sortBy) {
      case 'directory':
        break;
      case 'rating':
        list.sort((a, b) => b.rating - a.rating);
        break;
      case 'price_asc':
        list.sort((a, b) =>
          a.price == null || b.price == null
            ? Number(a.price == null) - Number(b.price == null)
            : a.price - b.price,
        );
        break;
      case 'price_desc':
        list.sort((a, b) =>
          a.price == null || b.price == null
            ? Number(a.price == null) - Number(b.price == null)
            : b.price - a.price,
        );
        break;
      case 'distance':
      default:
        // Distance sort makes sense only if we have search center, else keep original OSM order or rating
        if (pools.some((pool) => pool.distance != null)) {
          list.sort(
            (a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity),
          );
        } else {
          list.sort((a, b) => b.rating - a.rating);
        }
        break;
    }

    return list.sort((a, b) => Number(!!a.example) - Number(!!b.example));
  }, [pools, filters]);

  // Update filters handlers
  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const toggleArrayFilter = (key, value) => {
    setFilters((prev) => {
      const arr = prev[key];
      const updated = arr.includes(value)
        ? arr.filter((v) => v !== value)
        : [...arr, value];
      return { ...prev, [key]: updated };
    });
  };

  const resetFilters = () => setFilters(defaultFilters);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.types.length) count += filters.types.length;
    if (filters.features.length) count += filters.features.length;
    if (filters.activities.length) count += filters.activities.length;
    if (filters.amenities.length) count += filters.amenities.length;
    if (filters.pricingTypes.length) count += filters.pricingTypes.length;
    if (filters.openNow) count += 1;
    return count;
  }, [filters]);

  return (
    <PoolSearchContext.Provider
      value={{
        pools,
        loading: false,
        error: null,

        searchName,
        filters,
        results,
        favorites,
        bookings,

        searchLocation,
        searchCoordinates,
        fetchPoolById,
        updateFilter,
        toggleArrayFilter,
        resetFilters,
        applyPreferences: () =>
          setFilters({ ...defaultFilters, ...user?.preferences }),
        activeFilterCount,
        toggleFavorite,
        addBooking,
        cancelBooking,
      }}
    >
      {(favoritesFailed || bookingsFailed) && (
        <p role="alert">
          Browser storage unavailable. Changes may be lost when you leave.
        </p>
      )}
      {children}
    </PoolSearchContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const usePoolSearchContext = () => {
  const context = useContext(PoolSearchContext);
  if (!context) {
    throw new Error(
      'usePoolSearchContext must be used within a PoolSearchProvider',
    );
  }
  return context;
};
