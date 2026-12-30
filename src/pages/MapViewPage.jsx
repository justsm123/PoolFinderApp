import { hasCoordinates } from '../data/pools';
import { useDirectoryPage } from '../hooks/useDirectoryPage';
import { DirectoryPages } from '../components/shared/DirectoryPages';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import MapView from '../components/map/MapView';
import Badge from '../components/shared/Badge';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import StarRating from '../components/shared/StarRating';
import { usePoolSearchContext } from '../context/PoolSearchContext';

const MapViewPage = () => {
  const [params, setParams] = useSearchParams();
  const requested = params.get('pool');
  const [selection, setSelectedId] = useState(undefined);
  const navigate = useNavigate();

  const { results, loading, searchName, searchLocation, fetchPoolById } =
    usePoolSearchContext();

  const [locQuery, setLocQuery] = useState(
    requested || ['All pools', 'My Location'].includes(searchName)
      ? ''
      : searchName,
  );

  const handleLocationSearch = (e) => {
    e.preventDefault();
    if (requested) setParams({});
    setSelectedId(null);
    searchLocation(locQuery);
  };

  const requestedPool = requested ? fetchPoolById(requested) : null;
  const target = hasCoordinates(requestedPool) ? requestedPool : null;
  const selectedId = target?.id ?? selection;
  const listings = useMemo(() => {
    if (requested) return target ? [target] : [];
    return results.filter(hasCoordinates);
  }, [requested, target, results]);
  const pagination = useDirectoryPage(listings, 48);
  const selected = pagination.items.find((p) => p.id === selectedId);

  return (
    <>
      <Navbar />
      <div
        className="map-layout"
        style={{
          display: 'flex',
          height: 'calc(100vh - var(--navbar-height))',
          marginTop: 'var(--navbar-height)',
        }}
      >
        {/* Left panel */}
        <div
          className="map-panel"
          style={{
            width: 340,
            background: 'var(--bg-secondary)',
            borderRight: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            flexShrink: 0,
          }}
        >
          {/* Panel header */}
          <div
            style={{
              padding: '20px 20px 16px',
              borderBottom: '1px solid var(--border)',
            }}
          >
            <h2
              style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '1.1rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                marginBottom: 12,
              }}
            >
              🗺️ Pool Map
            </h2>

            {/* Quick location search */}
            <form
              onSubmit={handleLocationSearch}
              style={{ display: 'flex', gap: 6, marginBottom: 12 }}
            >
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'var(--bg-glass)',
                  border: '1.5px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  padding: '6px 10px',
                }}
              >
                <span style={{ fontSize: '0.9rem' }}>📍</span>
                <input
                  type="text"
                  placeholder="Pool, city, state or ZIP"
                  aria-label="Search map"
                  value={locQuery}
                  onChange={(e) => setLocQuery(e.target.value)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem',
                    width: '100%',
                  }}
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                style={{
                  padding: '0 12px',
                  fontSize: '0.75rem',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                Go
              </button>
            </form>

            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {requested ? (
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => setParams({})}
                >
                  Back to map results
                </button>
              ) : (
                <>
                  {listings.length} pools ·{' '}
                  <span
                    style={{ color: 'var(--accent-cyan)', fontWeight: 650 }}
                  >
                    {searchName}
                  </span>
                </>
              )}
            </p>
          </div>

          <div style={{ padding: '0 12px' }}>
            <DirectoryPages {...pagination} />
            {pagination.pageCount > 1 && (
              <small>Map shows this page of results.</small>
            )}
          </div>
          {/* Pool list */}
          <div
            className="map-results"
            key={pagination.page}
            style={{
              overflowY: 'auto',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {loading ? (
              <div
                style={{
                  display: 'flex',
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '40px 0',
                }}
              >
                <LoadingSpinner />
              </div>
            ) : listings.length === 0 ? (
              <div
                style={{
                  padding: '40px 20px',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: '0.85rem',
                }}
              >
                {requested
                  ? 'This pool has no available map location.'
                  : 'No pools found in this area. Try searching another location.'}
              </div>
            ) : (
              pagination.items.map((pool) => (
                <div
                  key={pool.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selectedId === pool.id}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedId(pool.id);
                    }
                  }}
                  onClick={() => setSelectedId(pool.id)}
                  style={{
                    padding: '14px 20px',
                    cursor: 'pointer',
                    borderBottom: '1px solid var(--border)',
                    background:
                      selectedId === pool.id
                        ? 'rgba(0,196,204,0.08)'
                        : 'transparent',
                    borderLeft: `3px solid ${selectedId === pool.id ? 'var(--accent-cyan)' : 'transparent'}`,
                    transition: 'var(--transition)',
                  }}
                  onMouseEnter={(e) => {
                    if (selectedId !== pool.id)
                      e.currentTarget.style.background = 'var(--bg-glass)';
                  }}
                  onMouseLeave={(e) => {
                    if (selectedId !== pool.id)
                      e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '0.88rem',
                        color: 'var(--text-primary)',
                        lineHeight: 1.3,
                      }}
                    >
                      {pool.name}
                    </div>
                    <span
                      style={{
                        fontWeight: 800,
                        fontSize: '0.85rem',
                        color: 'var(--accent-cyan)',
                        flexShrink: 0,
                      }}
                    >
                      {pool.priceDisplay}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ fontSize: 12, width: '100%' }}>
                      {pool.address}
                    </span>
                    <Badge type={pool.type} />
                    <StarRating
                      rating={pool.rating}
                      size="sm"
                      showNumber={false}
                    />
                    {pool.distance > 0 && (
                      <span
                        style={{
                          fontSize: '0.72rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {pool.distance} mi
                      </span>
                    )}
                    <span
                      className={pool.isOpenNow ? 'open-badge' : 'closed-badge'}
                      style={{ fontSize: '0.72rem' }}
                    >
                      {pool.example
                        ? 'Demo'
                        : (pool.features[0] ?? 'Check access')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Selected pool detail panel */}
          {selected && !loading && (
            <div
              className="map-selection"
              style={{
                maxHeight: '45%',
                overflowY: 'auto',
                flexShrink: 0,
                borderTop: '1px solid var(--border-accent)',
                padding: '16px 20px',
                background: 'rgba(0,196,204,0.06)',
                animation: 'fadeInUp 0.2s ease',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: 10,
                }}
              >
                <div style={{ maxWidth: '70%' }}>
                  <div
                    style={{
                      fontFamily: 'var(--font-heading)',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      color: 'var(--text-primary)',
                      marginBottom: 4,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {selected.name}
                  </div>
                  <StarRating rating={selected.rating} size="sm" />
                </div>
                <span
                  style={{
                    fontWeight: 800,
                    fontSize: '1.1rem',
                    color: 'var(--accent-cyan)',
                  }}
                >
                  {selected.priceDisplay}
                </span>
              </div>
              <p
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)',
                  marginBottom: 12,
                  lineHeight: 1.6,
                }}
              >
                {selected.address}
              </p>
              <button
                className="btn btn-primary btn-sm"
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  display: 'flex',
                }}
                onClick={() => navigate(`/pool/${selected.id}`)}
              >
                View Full Details →
              </button>
            </div>
          )}
        </div>

        {/* Map */}
        <div className="map-canvas" style={{ flex: 1, position: 'relative' }}>
          {loading ? (
            <div
              style={{
                width: '100%',
                height: '100%',
                background: 'var(--bg-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <LoadingSpinner />
            </div>
          ) : listings.length === 0 ? (
            <p role="status">No markers available.</p>
          ) : (
            <MapView
              selectedId={selectedId}
              onSelect={setSelectedId}
              poolList={pagination.items}
            />
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .map-layout { flex-direction: column; }
          .map-panel { width: 100% !important; height: 46%; overflow-y: auto !important; }
          .map-panel > div { flex-shrink: 0 !important; }
          .map-results { min-height: 150px; }
          .map-selection { order: -1; max-height: none !important; }
          .map-canvas { min-height: 0; }
        }
      `}</style>
    </>
  );
};

export default MapViewPage;
