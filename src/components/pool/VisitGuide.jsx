import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Clock3,
  MapPin,
  Navigation,
  Phone,
  Ticket,
  Waves,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { hasCoordinates } from '../../data/pools';
import lanes from '../../photos/lanes.jpg';
import garden from '../../photos/garden.jpg';
import coast from '../../photos/coast.jpg';
import './VisitGuide.css';

function Gallery({ pool }) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState([]);
  const photos = [...new Set([...(pool.images || []), pool.imageUrl])].filter(
    (url) => url && !failed.includes(url),
  );
  const current = index % (photos.length || 1);
  const example = pool.features.includes('Indoor')
    ? lanes
    : pool.features.includes('Outdoor')
      ? garden
      : coast;
  return (
    <figure className="visit-photo">
      <img
        src={photos[current] || example}
        alt={photos.length ? pool.name + ' photo ' + (current + 1) : ''}
        referrerPolicy="no-referrer"
        onError={
          photos.length
            ? () => setFailed((old) => [...old, photos[current]])
            : undefined
        }
      />
      {!photos.length && <figcaption>Illustrative photo</figcaption>}
      {photos.length > 1 && (
        <div className="visit-controls">
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() =>
              setIndex((current + photos.length - 1) % photos.length)
            }
          >
            <ChevronLeft />
          </button>
          <span aria-live="polite">
            {current + 1} / {photos.length}
          </span>
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => setIndex((current + 1) % photos.length)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </figure>
  );
}

const days = {
  Mo: 'Mon',
  Tu: 'Tue',
  We: 'Wed',
  Th: 'Thu',
  Fr: 'Fri',
  Sa: 'Sat',
  Su: 'Sun',
};
function Schedule({ hours, mapped }) {
  if (!hours) return null;
  const entries = hours
    .split(mapped ? /;|\n/ : /\n/)
    .map((row) => row.trim())
    .filter(Boolean);
  const rows = entries.map((entry, i) => {
    const text = mapped
      ? entry
          .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/g, (d) => days[d])
          .replace(/\boff\b/g, 'Closed')
      : entry;
    const match = text.match(
      /^((?:mon|tue|wed|thu|fri|sat|sun)[a-z]*(?:\s*[-–,]\s*[a-z]+)*)[:\s]+(.+)$/i,
    );
    return (
      <li key={i}>
        {match ? (
          <>
            <span>{match[1]}</span>
            <strong>{match[2]}</strong>
          </>
        ) : (
          text
        )}
      </li>
    );
  });
  return (
    <section className="visit-hours">
      <h3>
        <Clock3 /> Hours
      </h3>
      <ul>{rows.slice(0, 3)}</ul>
      {rows.length > 3 && (
        <details>
          <summary>Full schedule</summary>
          <ul>{rows.slice(3)}</ul>
        </details>
      )}
    </section>
  );
}

export default function VisitGuide({ pool }) {
  const mapped = pool.source === 'OpenStreetMap';
  const exact = hasCoordinates(pool);
  const destination = exact ? pool.lat + ',' + pool.lng : pool.address;
  const tags = [
    ...new Set([...pool.features, ...pool.amenities, ...pool.activities]),
  ].filter(
    (label) =>
      label !== 'Wheelchair Access' || !pool.features.includes('Accessibility'),
  );
  const website = mapped ? pool.site : pool.website;
  const fee =
    /^\d+(\.\d{1,2})?$/.test(pool.pricing) &&
    ![
      'ON',
      'QC',
      'BC',
      'AB',
      'MB',
      'NB',
      'NL',
      'NS',
      'NT',
      'NU',
      'PE',
      'SK',
      'YT',
    ].includes(pool.state)
      ? '$' + pool.pricing
      : pool.pricing;
  return (
    <div className="visit-guide">
      <div className="visit-main">
        <Gallery pool={pool} />
        <section className="visit-about">
          {pool.managedDemo && (
            <strong>Demo listing · Details are simulated.</strong>
          )}
          <h2>
            <Waves />{' '}
            {pool.kind ||
              (pool.type === 'Unverified'
                ? 'Swimming facility'
                : pool.type + ' pool')}
          </h2>
          {pool.description && <p>{pool.description}</p>}
          {tags.length > 0 && (
            <ul aria-label="Pool features">
              {tags.map((label) => (
                <li key={label}>
                  <Check />
                  {label}
                </li>
              ))}
            </ul>
          )}
          {mapped && (
            <p className="visit-note">
              Community map data ·{' '}
              {pool.street ? 'Mapped address' : 'Approximate postal area'}.
              Confirm access before your visit.
            </p>
          )}
        </section>
      </div>
      <aside className="visit-plan">
        <h2>Plan your swim</h2>
        {pool.access && <strong className="visit-access">{pool.access}</strong>}
        {fee && (
          <div className="visit-fee">
            <h3>
              <Ticket /> Admission
            </h3>
            <strong>{fee}</strong>
          </div>
        )}
        <Schedule hours={pool.hours} mapped={mapped} />
        {(!fee || !pool.hours) && (
          <p className="visit-note">
            {!fee && !pool.hours
              ? 'Hours and admission are'
              : !fee
                ? 'Admission is'
                : 'Hours are'}{' '}
            unlisted.
          </p>
        )}
        <div className="visit-place">
          <MapPin />
          <div>
            {pool.address}
            {exact && (
              <Link to={'/map?pool=' + encodeURIComponent(pool.id)}>
                See on map
              </Link>
            )}
          </div>
        </div>
        {pool.phone && (
          <a className="visit-call" href={'tel:' + pool.phone}>
            <Phone />
            {pool.phone}
          </a>
        )}
        {pool.bookingUrl && (
          <a
            className="visit-action"
            href={pool.bookingUrl}
            target="_blank"
            rel="noreferrer"
          >
            Book a visit <ArrowUpRight />
          </a>
        )}
        {pool.access !== 'No public access' &&
          pool.access !== 'Private access' && (
            <a
              className={'visit-action' + (pool.bookingUrl ? ' secondary' : '')}
              href={
                'https://www.google.com/maps/dir/?api=1&destination=' +
                encodeURIComponent(destination)
              }
              target="_blank"
              rel="noreferrer"
            >
              <Navigation /> Google Maps directions
            </a>
          )}
        {website && website !== pool.bookingUrl && (
          <a
            className="visit-site"
            href={website}
            target="_blank"
            rel="noreferrer"
          >
            {pool.source === 'NYC Parks' || pool.source === 'Atlanta Aquatics'
              ? pool.source
              : 'Facility website'}{' '}
            <ArrowUpRight />
          </a>
        )}
        {mapped && (
          <small>
            ©{' '}
            <a href={pool.website} target="_blank" rel="noreferrer">
              OpenStreetMap contributors
            </a>{' '}
            · Dec 2026
          </small>
        )}
      </aside>
    </div>
  );
}
