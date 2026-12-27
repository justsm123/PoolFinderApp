import PropTypes from 'prop-types';
import { useState } from 'react';
import { usePoolSearchContext } from '../../context/PoolSearchContext';

function localDate(dayOffset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const BookingCard = ({ pool }) => {
  const { addBooking } = usePoolSearchContext();
  const [date, setDate] = useState(() => localDate(1));
  const [timeSlot, setTimeSlot] = useState('Afternoon (12:00 PM – 4:00 PM)');
  const [guests, setGuests] = useState(2);
  const [isBooked, setIsBooked] = useState(false);
  const [bookingCode, setBookingCode] = useState('');

  // Calculate pricing breakdown
  const isHourly = pool.priceType === 'Hourly Rental';
  const isFree = pool.price === 0 || pool.priceType === 'Free';

  // Base cost calculation
  const basePrice = pool.price || 0;
  const slotHours = 4; // Each slot is 4 hours
  const subtotal = isHourly ? basePrice * slotHours : basePrice * guests;

  const serviceFee = isFree ? 0 : Math.round(subtotal * 0.08 * 100) / 100;
  const total = subtotal + serviceFee;

  const handleBook = (e) => {
    e.preventDefault();
    if (!date) return;

    const code =
      'SWIM-' + Math.random().toString(36).substring(2, 8).toUpperCase();

    addBooking({
      id: code,
      poolId: pool.id,
      poolName: pool.name,
      poolGradient: pool.gradient,
      poolAddress: pool.address,
      date,
      timeSlot,
      guests,
      totalPrice: isFree ? 'Free' : `$${total.toFixed(2)}`,
      createdAt: new Date().toISOString(),
    });

    setBookingCode(code);
    setIsBooked(true);
  };

  if (isBooked) {
    return (
      <div
        className="glass-card"
        style={{
          padding: 28,
          textAlign: 'center',
          animation: 'fadeIn 0.4s ease both',
          border: '1.5px solid var(--accent-cyan)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: -20,
            right: -20,
            width: 80,
            height: 80,
            background: 'rgba(0, 196, 204, 0.1)',
            borderRadius: '50%',
          }}
        />

        <div style={{ fontSize: '3.5rem', marginBottom: 16 }}>🎉</div>
        <h3
          style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '1.3rem',
            fontWeight: 800,
            color: 'var(--text-primary)',
            marginBottom: 8,
          }}
        >
          Swim Booked!
        </h3>
        <p
          style={{
            fontSize: '0.85rem',
            color: 'var(--text-secondary)',
            marginBottom: 20,
          }}
        >
          Your reservation is confirmed. Show this receipt when you arrive.
        </p>

        <div
          style={{
            background: 'rgba(255, 255, 255, 0.5)',
            border: '1px dashed var(--border-accent)',
            borderRadius: 'var(--radius-md)',
            padding: '16px 20px',
            marginBottom: 20,
            textAlign: 'left',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.78rem',
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>Code:</span>
            <span
              style={{
                fontWeight: 800,
                fontFamily: 'monospace',
                color: 'var(--accent-cyan)',
                fontSize: '0.9rem',
              }}
            >
              {bookingCode}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.78rem',
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>Date:</span>
            <span style={{ fontWeight: 600 }}>{date}</span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.78rem',
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>Time:</span>
            <span style={{ fontWeight: 600 }}>{timeSlot.split(' ')[0]}</span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.78rem',
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>Guests:</span>
            <span style={{ fontWeight: 600 }}>
              {guests} {guests === 1 ? 'person' : 'people'}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.78rem',
              borderTop: '1px solid var(--border)',
              paddingTop: 6,
            }}
          >
            <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
              Paid:
            </span>
            <span style={{ fontWeight: 800, color: 'var(--accent-cyan)' }}>
              {isFree ? 'Free' : `$${total.toFixed(2)}`}
            </span>
          </div>
        </div>

        <button
          className="btn btn-outline btn-sm"
          onClick={() => setIsBooked(false)}
          style={{ width: '100%', justifyContent: 'center' }}
        >
          Book another slot
        </button>
      </div>
    );
  }

  return (
    <div className="glass-card" style={{ padding: 28, position: 'relative' }}>
      <h3
        style={{
          fontFamily: 'var(--font-heading)',
          fontSize: '1.25rem',
          fontWeight: 800,
          marginBottom: 4,
          color: 'var(--text-primary)',
        }}
      >
        📅 Reserve a Swim
      </h3>
      <p
        style={{
          fontSize: '0.8rem',
          color: 'var(--text-muted)',
          marginBottom: 20,
        }}
      >
        Secure your entry time and avoid long lines.
      </p>

      <form
        onSubmit={handleBook}
        style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        {/* Date selection */}
        <div className="input-group">
          <label
            htmlFor="booking-date"
            className="input-label"
            style={{ fontSize: '0.75rem' }}
          >
            Select Date
          </label>
          <input
            id="booking-date"
            type="date"
            className="input-field"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            min={localDate()}
            style={{ padding: '10px 14px' }}
          />
        </div>

        {/* Time slot selection */}
        <div className="input-group">
          <label
            htmlFor="booking-time"
            className="input-label"
            style={{ fontSize: '0.75rem' }}
          >
            Preferred Time Slot
          </label>
          <select
            id="booking-time"
            className="input-field"
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value)}
            style={{ padding: '10px 14px', cursor: 'pointer' }}
          >
            <option>Morning (8:00 AM – 12:00 PM)</option>
            <option>Afternoon (12:00 PM – 4:00 PM)</option>
            <option>Evening (4:00 PM – 8:00 PM)</option>
          </select>
        </div>

        {/* Guests count */}
        <div className="input-group">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <label
              htmlFor="booking-guests"
              className="input-label"
              style={{ fontSize: '0.75rem' }}
            >
              Guests
            </label>
            <span
              style={{
                fontSize: '0.8rem',
                fontWeight: 700,
                color: 'var(--accent-cyan)',
              }}
            >
              {guests} {guests === 1 ? 'Guest' : 'Guests'}
            </span>
          </div>
          <input
            id="booking-guests"
            type="range"
            min="1"
            max="15"
            value={guests}
            onChange={(e) => setGuests(parseInt(e.target.value))}
            style={{
              accentColor: 'var(--accent-cyan)',
              height: 6,
              background: 'var(--border)',
              borderRadius: 3,
              cursor: 'pointer',
              marginTop: 6,
            }}
          />
        </div>

        {/* Cost breakdown */}
        <div
          style={{
            background: 'var(--bg-glass)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            marginTop: 6,
          }}
        >
          {isFree ? (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span
                style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}
              >
                Admission:
              </span>
              <span
                style={{
                  fontSize: '0.9rem',
                  fontWeight: 800,
                  color: '#22d37a',
                }}
              >
                Free
              </span>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.8rem',
                }}
              >
                <span style={{ color: 'var(--text-secondary)' }}>
                  {isHourly
                    ? `Hourly Rate (${slotHours} hrs):`
                    : `Daily Pass (x${guests}):`}
                </span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                  {isHourly ? `$${basePrice}/hr` : `$${basePrice} each`}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.8rem',
                }}
              >
                <span style={{ color: 'var(--text-secondary)' }}>
                  Subtotal:
                </span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                  ${subtotal.toFixed(2)}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.8rem',
                }}
              >
                <span style={{ color: 'var(--text-secondary)' }}>
                  Tax & Service (8%):
                </span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                  ${serviceFee.toFixed(2)}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderTop: '1px solid var(--border)',
                  paddingTop: 6,
                  marginTop: 2,
                }}
              >
                <span
                  style={{
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                  }}
                >
                  Total:
                </span>
                <span
                  style={{
                    fontSize: '1.05rem',
                    fontWeight: 900,
                    color: 'var(--accent-cyan)',
                    fontFamily: 'var(--font-heading)',
                  }}
                >
                  ${total.toFixed(2)}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Book Button */}
        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
        >
          🏊 Book Swim Session
        </button>
      </form>
    </div>
  );
};

BookingCard.propTypes = {
  pool: PropTypes.object.isRequired,
};

export default BookingCard;
