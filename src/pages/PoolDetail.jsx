import { hasCoordinates } from '../data/pools';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Footer from '../components/layout/Footer';
import Navbar from '../components/layout/Navbar';
import ActivitiesList from '../components/pool/ActivitiesList';
import AmenitiesGrid from '../components/pool/AmenitiesGrid';
import BookingCard from '../components/pool/BookingCard';
import CrowdMeter from '../components/pool/CrowdMeter';
import HoursTable from '../components/pool/HoursTable';
import PoolGallery from '../components/pool/PoolGallery';
import PoolInfoCard from '../components/pool/PoolInfoCard';
import PricingCard from '../components/pool/PricingCard';
import ReviewSection from '../components/pool/ReviewSection';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import PoolCard from '../components/shared/PoolCard';
import { usePoolSearchContext } from '../context/PoolSearchContext';

const PoolDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    fetchPoolById,
    results,
    pools,
    favorites = [],
    toggleFavorite,
  } = usePoolSearchContext();
  const isFavorited = favorites.includes(String(id));

  const [pool, setPool] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const getPool = async () => {
      setLoading(true);
      const data = await fetchPoolById(id);
      if (active) {
        setPool(data);
        setLoading(false);
      }
    };
    getPool();
    return () => {
      active = false;
    };
  }, [id, fetchPoolById]);

  if (loading) {
    return (
      <>
        <Navbar />
        <div
          className="page-wrapper"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '80vh',
          }}
        >
          <LoadingSpinner />
        </div>
        <Footer />
      </>
    );
  }

  if (!pool) {
    return (
      <>
        <Navbar />
        <div
          className="page-wrapper"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '60vh',
            gap: 16,
          }}
        >
          <span style={{ fontSize: '4rem' }}>🏊</span>
          <h2
            style={{
              fontFamily: 'var(--font-heading)',
              color: 'var(--text-primary)',
            }}
          >
            Pool not found
          </h2>
          <button
            className="btn btn-primary"
            onClick={() => navigate('/search')}
          >
            Browse all pools
          </button>
        </div>
        <Footer />
      </>
    );
  }

  // Related pools (same type, excluding current, looking in current search results, fallback to all pools in memory)
  const sourceList = results.length > 1 ? results : pools;
  const distanceTo = (other) =>
    hasCoordinates(pool) && hasCoordinates(other)
      ? Math.hypot(other.lat - pool.lat, other.lng - pool.lng)
      : Infinity;
  const related = sourceList
    .filter(
      (p) =>
        p.state === pool.state &&
        String(p.id) !== String(pool.id) &&
        !p.example,
    )
    .sort((a, b) => distanceTo(a) - distanceTo(b))
    .slice(0, 3);

  return (
    <>
      <Navbar />
      <div className="page-wrapper">
        {/* Hero banner */}
        <div
          style={{
            paddingTop: 20,
            textAlign: 'left',
            overflowWrap: 'anywhere',
            background:
              'linear-gradient(115deg, #001d34, #004660 70%, #006370)',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'flex-end',
          }}
        >
          <div
            className="container"
            style={{ position: 'relative', zIndex: 1, paddingBottom: 24 }}
          >
            {/* Breadcrumb */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: 12,
                fontSize: '0.82rem',
                color: '#e2f7ff',
              }}
            >
              <Link to="/" style={{ color: '#e2f7ff' }}>
                Home
              </Link>
              <span>›</span>
              <Link to="/search" style={{ color: '#e2f7ff' }}>
                Search
              </Link>
              <span>›</span>
              <span style={{ color: '#fff' }}>{pool.name}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                gap: 20,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <h1
                  style={{
                    fontFamily: 'var(--font-heading)',
                    fontSize: 'clamp(1.6rem, 4vw, 2.4rem)',
                    fontWeight: 900,
                    color: '#fff',
                    marginBottom: 4,
                  }}
                >
                  {pool.name}
                </h1>
                <p style={{ color: '#e2f7ff', fontSize: '0.9rem' }}>
                  📍 {pool.address}
                </p>
              </div>
              <button
                onClick={() => toggleFavorite(pool.id)}
                aria-label={
                  isFavorited ? 'Remove from favorites' : 'Save to favorites'
                }
                style={{
                  background: isFavorited
                    ? 'rgba(251, 146, 60, 0.25)'
                    : 'rgba(255, 255, 255, 0.15)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)',
                  border: `1.5px solid ${isFavorited ? 'var(--accent-coral)' : 'rgba(255, 255, 255, 0.3)'}`,
                  borderRadius: 'var(--radius-full)',
                  padding: '8px 18px',
                  color: '#fff',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  transition: 'var(--transition)',
                  marginBottom: 4,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  if (!isFavorited) e.currentTarget.style.borderColor = '#fff';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  if (!isFavorited)
                    e.currentTarget.style.borderColor =
                      'rgba(255, 255, 255, 0.3)';
                }}
              >
                <span>
                  {isFavorited ? '❤️ Saved to Oasis' : '🤍 Save to Oasis'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="container" style={{ padding: '32px 24px 80px' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit,minmax(min(100%,360px),1fr))',
              gap: 28,
              alignItems: 'start',
            }}
          >
            {/* Left column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {pool.example && !pool.managedDemo ? (
                <>
                  <strong>
                    Demo listing · Prices, reviews, availability and bookings
                    are simulated.
                  </strong>
                  <PoolGallery pool={pool} />
                  <AmenitiesGrid amenities={pool.amenities} />
                  <ActivitiesList activities={pool.activities} />
                  <ReviewSection
                    reviews={pool.reviews}
                    rating={pool.rating}
                    reviewCount={pool.reviewCount}
                  />
                </>
              ) : (
                <article className="glass-card" style={{ padding: 28 }}>
                  {pool.managedDemo && (
                    <strong>Demo listing · Details are simulated.</strong>
                  )}
                  <h2>{pool.features[0] ?? 'Facility'} details</h2>
                  {(pool.images ?? (pool.imageUrl ? [pool.imageUrl] : [])).map(
                    (url, index) => (
                      <img
                        key={index}
                        src={url}
                        alt={pool.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        style={{
                          width: '100%',
                          maxHeight: 360,
                          objectFit: 'cover',
                          borderRadius: 12,
                        }}
                      />
                    ),
                  )}
                  <p
                    style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}
                  >
                    {pool.description}
                  </p>
                  {pool.hours && (
                    <>
                      <h3>Hours</h3>
                      <p
                        style={{
                          whiteSpace: 'pre-line',
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {pool.hours}
                      </p>
                    </>
                  )}
                  {pool.pricing && (
                    <p>
                      <strong>Entry fee</strong> {pool.pricing}
                    </p>
                  )}
                  {pool.source === 'PoolFinder' && (
                    <p>
                      {[
                        ...new Set([
                          ...pool.features,
                          ...pool.amenities,
                          ...pool.activities,
                        ]),
                      ].join(' · ')}
                    </p>
                  )}
                  {pool.phone && (
                    <p>
                      <a href={'tel:' + pool.phone}>{pool.phone}</a>
                    </p>
                  )}
                  {pool.bookingUrl && (
                    <p>
                      <a
                        href={pool.bookingUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Book a visit ↗
                      </a>
                    </p>
                  )}
                  {pool.website && (
                    <a href={pool.website} target="_blank" rel="noreferrer">
                      {pool.source === 'PoolFinder'
                        ? 'Visit facility website'
                        : 'Visit ' + pool.source}{' '}
                      ↗
                    </a>
                  )}
                </article>
              )}
            </div>

            {/* Right sidebar */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
                position: 'sticky',
                top: 'calc(var(--navbar-height) + 16px)',
              }}
            >
              {pool.example && !pool.managedDemo ? (
                <>
                  <PoolInfoCard pool={pool} />
                  <CrowdMeter key={pool.id} poolId={pool.id} />
                  <BookingCard pool={pool} />
                  <HoursTable hours={pool.hours} />
                  <PricingCard
                    pricing={pool.pricing}
                    priceType={pool.priceType}
                  />
                </>
              ) : (
                <>
                  <a
                    className="btn btn-primary"
                    target="_blank"
                    rel="noreferrer"
                    href={
                      'https://www.google.com/maps/dir/?api=1&destination=' +
                      encodeURIComponent(
                        hasCoordinates(pool)
                          ? pool.lat + ',' + pool.lng
                          : pool.address,
                      )
                    }
                  >
                    Directions in Google Maps ↗
                  </a>
                  <p>
                    Opens Google with the pool destination. Google can use your
                    location according to your permissions. Confirm the entrance
                    before visiting.
                  </p>
                </>
              )}
              {hasCoordinates(pool) && (
                <div
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '16px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ textAlign: 'left' }}>
                    <p
                      style={{
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        fontSize: '0.85rem',
                        marginBottom: 2,
                      }}
                    >
                      Pool location
                    </p>
                    <p
                      style={{
                        fontSize: '0.72rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      View nearby facilities
                    </p>
                  </div>
                  <Link
                    to={`/map?pool=${encodeURIComponent(pool.id)}`}
                    className="btn btn-outline btn-sm"
                    style={{
                      display: 'inline-flex',
                      padding: '6px 14px',
                      fontSize: '0.75rem',
                    }}
                  >
                    See on Map
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Related pools */}
          {related.length > 0 && (
            <div style={{ marginTop: 56 }}>
              <h2
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: '1.4rem',
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  marginBottom: 24,
                }}
              >
                More swimming facilities
              </h2>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                  gap: 22,
                }}
              >
                {related.map((p) => (
                  <PoolCard key={p.id} pool={p} />
                ))}
              </div>
            </div>
          )}
        </div>
        <Footer />
      </div>

      <style>{`
        @media (max-width: 900px) {
          .container > div { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </>
  );
};

export default PoolDetail;
