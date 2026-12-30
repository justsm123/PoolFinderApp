import { Flag, Heart } from 'lucide-react';
import VisitGuide from '../components/pool/VisitGuide';
import { hasCoordinates } from '../data/pools';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import ActivitiesList from '../components/pool/ActivitiesList';
import AmenitiesGrid from '../components/pool/AmenitiesGrid';
import BookingCard from '../components/pool/BookingCard';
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
              <div className="pool-actions">
                <button
                  type="button"
                  aria-pressed={isFavorited}
                  aria-label={
                    isFavorited ? 'Remove from favorites' : 'Save to favorites'
                  }
                  onClick={() => toggleFavorite(pool.id)}
                >
                  <Heart
                    size={17}
                    fill={isFavorited ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  {isFavorited ? 'Saved to Oasis' : 'Save to Oasis'}
                </button>
                <Link
                  to={
                    '/contact?category=listing&pool=' +
                    encodeURIComponent(pool.id)
                  }
                >
                  <Flag size={16} aria-hidden="true" /> Report an issue
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="container" style={{ padding: '32px 24px 80px' }}>
          {pool.example && !pool.managedDemo ? (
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
              <div
                style={{ display: 'flex', flexDirection: 'column', gap: 24 }}
              >
                <strong>
                  Demo listing · Prices, reviews, availability and bookings are
                  simulated.
                </strong>
                <PoolGallery pool={pool} />
                <AmenitiesGrid amenities={pool.amenities} />
                <ActivitiesList activities={pool.activities} />
                <ReviewSection
                  reviews={pool.reviews}
                  rating={pool.rating}
                  reviewCount={pool.reviewCount}
                />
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
                <PoolInfoCard pool={pool} />
                <BookingCard pool={pool} />
                <HoursTable hours={pool.hours} />
                <PricingCard
                  pricing={pool.pricing}
                  priceType={pool.priceType}
                />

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
          ) : (
            <VisitGuide key={pool.id} pool={pool} />
          )}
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
