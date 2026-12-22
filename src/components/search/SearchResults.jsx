import { useDirectoryPage } from '../../hooks/useDirectoryPage';
import { DirectoryPages } from '../shared/DirectoryPages';
import PropTypes from 'prop-types';
import EmptyState from '../shared/EmptyState';
import PoolCard from '../shared/PoolCard';
import SortDropdown from './SortDropdown';

const SearchResults = ({
  results,
  total,
  filters,
  updateFilter,
  resetFilters,
}) => {
  const pagination = useDirectoryPage(results);
  return (
    <div style={{ flex: 1 }}>
      {/* Results header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 24,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          <span
            style={{
              fontWeight: 700,
              color: 'var(--text-primary)',
              fontSize: '1rem',
            }}
          >
            {results.length}
          </span>{' '}
          of {total} pools found
          {filters.query && (
            <span>
              {' '}
              for{' '}
              <em style={{ color: 'var(--accent-cyan)' }}>
                &quot;{filters.query}&quot;
              </em>
            </span>
          )}
        </p>
        <SortDropdown
          value={filters.sortBy}
          onChange={(v) => updateFilter('sortBy', v)}
        />
      </div>

      <p style={{ marginBottom: 18, fontSize: 14 }}>
        Coverage varies. ZIP searches show pools within 25 miles of the ZIP
        center. Confirm access and hours before visiting. Demo listings appear
        last.
      </p>
      <DirectoryPages {...pagination} />
      {results.length === 0 ? (
        <EmptyState onReset={resetFilters} />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fill, minmax(min(290px,100%), 1fr))',
            gap: 22,
          }}
        >
          {pagination.items.map((pool, i) => (
            <div
              key={pool.id}
              style={{
                animation: `fadeInUp 0.4s ease ${Math.min(i, 5) * 0.06}s both`,
              }}
            >
              <PoolCard pool={pool} />
            </div>
          ))}
        </div>
      )}
      <DirectoryPages {...pagination} />
    </div>
  );
};

SearchResults.propTypes = {
  results: PropTypes.array.isRequired,
  total: PropTypes.number.isRequired,
  filters: PropTypes.object.isRequired,
  updateFilter: PropTypes.func.isRequired,
  resetFilters: PropTypes.func.isRequired,
};
export default SearchResults;
