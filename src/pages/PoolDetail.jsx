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
  const related = sourceList
    .filter(
      (p) =>
        p.state === pool.state &&
        String(p.id) !== String(pool.id) &&
        !p.example,
    )
    .sort(
      (a, b) =>
        Math.hypot(a.lat - pool.lat, a.lng - pool.lng) -
        Math.hypot(b.lat - pool.lat, b.lng - pool.lng),
    )
    .slice(0, 3);

  return (
    <>
      <Navbar />
      <div className="page-wrapper">
        {/* Hero banner */}
        <div
          style={{
            height: 280,
            background: pool.gradient,
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'flex-end',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(to bottom, transparent 40%, rgba(240,248,255,0.85))',
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(ellipse at 20% 50%, rgba(255,255,255,0.06) 0%, transparent 60%)',
            }}
          />
          <svg
            style={{ position: 'absolute', bottom: 0, left: 0, width: '100%' }}
            viewBox="0 0 1440 100"
            preserveAspectRatio="none"
            height="100"
          >
            <path
              d="M0,60 C360,100 1080,20 1440,60 L1440,100 L0,100 Z"
              fill="var(--bg-primary)"
              opacity="0.7"
            />
          </svg>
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
                color: 'rgba(255,255,255,0.6)',
              }}
            >
              <Link to="/" style={{ color: 'rgba(255,255,255,0.6)' }}>
                Home
              </Link>
              <span>›</span>
              <Link to="/search" style={{ color: 'rgba(255,255,255,0.6)' }}>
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
                <p
                  style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.9rem' }}
                >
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
              {pool.example ? (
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
                  <h2>{pool.features[0] ?? 'Facility'} details</h2>
                  <p>{pool.description}</p>
                  <a href={pool.website} target="_blank" rel="noreferrer">
                    Visit {pool.source} ↗
                  </a>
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
              {pool.example ? (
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
                      encodeURIComponent(pool.lat + ',' + pool.lng)
                    }
                  >
                    Directions in Google Maps ↗
                  </a>
                  <p>
                    Opens Google with the pool destination. Google can use your
                    location according to your permissions. The pin marks the
                    pool, not necessarily the entrance.
                  </p>
                </>
              )}
              {/* CTA */}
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
                    See on Map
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
                  to="/map"
                  className="btn btn-outline btn-sm"
                  style={{
                    display: 'inline-flex',
                    padding: '6px 14px',
                    fontSize: '0.75rem',
                  }}
                >
                  🗺️ Map View
                </Link>
              </div>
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
