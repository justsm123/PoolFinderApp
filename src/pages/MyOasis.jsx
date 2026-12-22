import { useState } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/layout/Footer';
import Navbar from '../components/layout/Navbar';
import EmptyState from '../components/shared/EmptyState';
import PoolCard from '../components/shared/PoolCard';
import { usePoolSearchContext } from '../context/PoolSearchContext';
import { pools as mockPools } from '../data/pools';

const MyOasis = () => {
  const {
    favorites = [],
    bookings = [],
    cancelBooking,
    pools = [],
  } = usePoolSearchContext();
  const [activeTab, setActiveTab] = useState('bookings'); // 'bookings' or 'favorites'

  // Map favorite IDs to full pool objects
  const favoritedPools = favorites
    .map((favId) => {
      return (
        pools.find((p) => String(p.id) === String(favId)) ||
        mockPools.find((p) => String(p.id) === String(favId))
      );
    })
    .filter(Boolean);

  const handleCancel = (bookingId) => {
    if (
      window.confirm('Are you sure you want to cancel this swim reservation?')
    ) {
      cancelBooking(bookingId);
    }
  };

  return (
    <>
      <Navbar />
      <div
        className="page-wrapper"
        style={{ minHeight: '85vh', paddingBottom: 80 }}
      >
        {/* Banner Header */}
        <div
          style={{
            background:
              'linear-gradient(135deg, rgba(0, 151, 167, 0.15), rgba(2, 136, 209, 0.15))',
            borderBottom: '1px solid var(--border)',
            padding: '48px 0 32px',
            textAlign: 'center',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Ripple overlay */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(circle at 70% 30%, rgba(255, 255, 255, 0.08) 0%, transparent 60%)',
              pointerEvents: 'none',
            }}
          />
          <div className="container">
            <span
              style={{
                fontSize: '2.5rem',
                marginBottom: 8,
                display: 'inline-block',
              }}
            >
              🏝️
            </span>
            <h1
              style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '2.2rem',
                fontWeight: 900,
                color: 'var(--text-primary)',
                marginBottom: 6,
              }}
            >
              My Oasis
            </h1>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: '0.95rem',
                maxWidth: 480,
                margin: '0 auto',
              }}
            >
              Your personal retreat. Manage your saved swim spots and upcoming
              pool reservations.
            </p>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="container" style={{ marginTop: 32 }}>
          <div
            style={{
              display: 'flex',
              borderBottom: '2px solid var(--border)',
              gap: 8,
              marginBottom: 32,
            }}
          >
            <button
              onClick={() => setActiveTab('bookings')}
              style={{
                padding: '12px 24px',
                fontSize: '0.95rem',
                fontWeight: 700,
                color:
                  activeTab === 'bookings'
                    ? 'var(--accent-cyan)'
                    : 'var(--text-secondary)',
                borderBottom: `3px solid ${activeTab === 'bookings' ? 'var(--accent-cyan)' : 'transparent'}`,
                marginBottom: -2,
                cursor: 'pointer',
                transition: 'var(--transition)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              📅 Reservations
              <span
                style={{
                  background:
                    activeTab === 'bookings'
                      ? 'var(--accent-cyan)'
                      : 'var(--border)',
                  color:
                    activeTab === 'bookings' ? '#fff' : 'var(--text-secondary)',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  borderRadius: 'var(--radius-full)',
                  padding: '2px 8px',
                }}
              >
                {bookings.length}
              </span>
            </button>
            <button
              onClick={() => setActiveTab('favorites')}
              style={{
                padding: '12px 24px',
                fontSize: '0.95rem',
                fontWeight: 700,
                color:
                  activeTab === 'favorites'
                    ? 'var(--accent-cyan)'
                    : 'var(--text-secondary)',
                borderBottom: `3px solid ${activeTab === 'favorites' ? 'var(--accent-cyan)' : 'transparent'}`,
                marginBottom: -2,
                cursor: 'pointer',
                transition: 'var(--transition)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              ❤️ Saved Pools
              <span
                style={{
                  background:
                    activeTab === 'favorites'
                      ? 'var(--accent-cyan)'
                      : 'var(--border)',
                  color:
                    activeTab === 'favorites'
                      ? '#fff'
                      : 'var(--text-secondary)',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  borderRadius: 'var(--radius-full)',
                  padding: '2px 8px',
                }}
              >
                {favoritedPools.length}
              </span>
            </button>
          </div>

          {/* Tab Content */}
          <div>
            {activeTab === 'bookings' && (
              <div style={{ animation: 'fadeIn 0.35s ease both' }}>
                {bookings.length === 0 ? (
                  <div
                    className="glass-card"
                    style={{ padding: 40, border: '1px dashed var(--border)' }}
                  >
                    <EmptyState
                      title="No Swim Bookings Yet"
                      message="Find public pools, private rentals, or hotel decks and book your swim spot."
                      onReset={null}
                    />
                    <div style={{ textAlign: 'center', marginTop: -20 }}>
                      <Link to="/search" className="btn btn-primary">
                        Browse Pools
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        'repeat(auto-fill, minmax(320px, 1fr))',
                      gap: 24,
                    }}
                  >
                    {bookings.map((booking) => (
                      <div
                        key={booking.id}
                        className="glass-card"
                        style={{
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                          border: '1px solid var(--border)',
                          boxShadow: 'var(--shadow-card)',
                          animation: 'fadeInUp 0.4s ease both',
                        }}
                      >
                        {/* Pool Header Style Card */}
                        <div
                          style={{
                            background:
                              booking.poolGradient ||
                              'linear-gradient(135deg, #00bcd4, #0288d1)',
                            padding: '20px 24px',
                            color: '#fff',
                            position: 'relative',
                          }}
                        >
                          <span
                            style={{
                              position: 'absolute',
                              top: 14,
                              right: 14,
                              background: 'rgba(255, 255, 255, 0.2)',
                              borderRadius: 'var(--radius-full)',
                              padding: '3px 10px',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              border: '1px solid rgba(255, 255, 255, 0.3)',
                            }}
                          >
                            Confirmed
                          </span>
                          <h3
                            style={{
                              fontFamily: 'var(--font-heading)',
                              fontSize: '1.2rem',
                              fontWeight: 800,
                              color: '#fff',
                              marginBottom: 4,
                            }}
                          >
                            {booking.poolName}
                          </h3>
                          <p
                            style={{
                              fontSize: '0.78rem',
                              color: 'rgba(255,255,255,0.85)',
                            }}
                          >
                            📍{' '}
                            {booking.poolAddress
                              ? booking.poolAddress.split(',')[0]
                              : ''}
                          </p>
                        </div>

                        {/* Booking details body */}
                        <div
                          style={{
                            padding: 24,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 14,
                            flex: 1,
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: '0.85rem',
                            }}
                          >
                            <span style={{ color: 'var(--text-muted)' }}>
                              Ticket Code:
                            </span>
                            <span
                              style={{
                                fontWeight: 800,
                                fontFamily: 'monospace',
                                color: 'var(--accent-cyan)',
                              }}
                            >
                              {booking.id}
                            </span>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: '0.85rem',
                            }}
                          >
                            <span style={{ color: 'var(--text-muted)' }}>
                              Date:
                            </span>
                            <span
                              style={{
                                fontWeight: 600,
                                color: 'var(--text-primary)',
                              }}
                            >
                              {booking.date}
                            </span>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: '0.85rem',
                            }}
                          >
                            <span style={{ color: 'var(--text-muted)' }}>
                              Time Slot:
                            </span>
                            <span
                              style={{
                                fontWeight: 600,
                                color: 'var(--text-primary)',
                              }}
                            >
                              {booking.timeSlot.split(' ')[0]}
                            </span>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: '0.85rem',
                            }}
                          >
                            <span style={{ color: 'var(--text-muted)' }}>
                              Guests:
                            </span>
                            <span
                              style={{
                                fontWeight: 600,
                                color: 'var(--text-primary)',
                              }}
                            >
                              {booking.guests}{' '}
                              {booking.guests === 1 ? 'Guest' : 'Guests'}
                            </span>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: '0.85rem',
                            }}
                          >
                            <span style={{ color: 'var(--text-muted)' }}>
                              Amount Paid:
                            </span>
                            <span
                              style={{
                                fontWeight: 800,
                                color: 'var(--accent-cyan)',
                              }}
                            >
                              {booking.totalPrice}
                            </span>
                          </div>

                          <div
                            style={{
                              marginTop: 'auto',
                              paddingTop: 14,
                              borderTop: '1px solid var(--border)',
                              display: 'flex',
                              gap: 10,
                            }}
                          >
                            <Link
                              to={`/pool/${booking.poolId}`}
                              className="btn btn-ghost btn-sm"
                              style={{ flex: 1, justifyContent: 'center' }}
                            >
                              Details
                            </Link>
                            <button
                              onClick={() => handleCancel(booking.id)}
                              className="btn btn-sm"
                              style={{
                                color: '#f06060',
                                border: '1px solid rgba(240, 96, 96, 0.25)',
                                background: 'rgba(240, 96, 96, 0.06)',
                                flex: 1,
                                justifyContent: 'center',
                                fontWeight: 700,
                              }}
                            >
                              Cancel Swim
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'favorites' && (
              <div style={{ animation: 'fadeIn 0.35s ease both' }}>
                {favoritedPools.length === 0 ? (
                  <div
                    className="glass-card"
                    style={{ padding: 40, border: '1px dashed var(--border)' }}
                  >
                    <EmptyState
                      title="No Saved Pools"
                      message="Bookmark pools you like and they will show up here for fast access."
                      onReset={null}
                    />
                    <div style={{ textAlign: 'center', marginTop: -20 }}>
                      <Link to="/search" className="btn btn-primary">
                        Find Pools
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        'repeat(auto-fill, minmax(280px, 1fr))',
                      gap: 24,
                    }}
                  >
                    {favoritedPools.map((pool) => (
                      <PoolCard key={pool.id} pool={pool} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default MyOasis;
