import '../../../public/accuracy.css';
import { Brand } from './Navbar';
import { Link } from 'react-router-dom';

const Footer = () => (
  <footer
    style={{
      background:
        'linear-gradient(180deg, var(--bg-secondary) 0%, #d4edf9 100%)',
      borderTop: '1px solid var(--border)',
      marginTop: 80,
      padding: '48px 0 28px',
    }}
  >
    <div className="container">
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 40,
          marginBottom: 40,
        }}
      >
        {/* Brand */}
        <div>
          <Brand />
          <p
            style={{
              fontSize: '0.85rem',
              color: 'var(--text-muted)',
              lineHeight: 1.7,
            }}
          >
            Discover the best pools near you — public, private, hotel, and more.
          </p>
        </div>

        {/* Explore */}
        <div>
          <h4
            style={{
              fontFamily: 'var(--font-heading)',
              fontWeight: 700,
              color: 'var(--text-primary)',
              marginBottom: 14,
              fontSize: '0.95rem',
            }}
          >
            Explore
          </h4>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              ['/', 'Home'],
              ['/search', 'Search Pools'],
              ['/map', 'Map View'],
              ['/contact', 'Contact us'],
            ].map(([to, label]) => (
              <li key={to}>
                <Link
                  to={to}
                  style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.color = 'var(--accent-cyan)')
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.color = 'var(--text-muted)')
                  }
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Pool Types */}
        <div>
          <h4
            style={{
              fontFamily: 'var(--font-heading)',
              fontWeight: 700,
              color: 'var(--text-primary)',
              marginBottom: 14,
              fontSize: '0.95rem',
            }}
          >
            Pool Types
          </h4>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              'Public Pools',
              'Private Rentals',
              'Hotel Pools',
              'Community Pools',
              'Athletic Clubs',
            ].map((t) => (
              <li key={t}>
                <Link
                  to="/search"
                  style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.color = 'var(--accent-cyan)')
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.color = 'var(--text-muted)')
                  }
                >
                  {t}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Location */}
        <div>
          <h4
            style={{
              fontFamily: 'var(--font-heading)',
              fontWeight: 700,
              color: 'var(--text-primary)',
              marginBottom: 14,
              fontSize: '0.95rem',
            }}
          >
            Location
          </h4>
          <p
            style={{
              fontSize: '0.85rem',
              color: 'var(--text-muted)',
              lineHeight: 1.8,
            }}
          >
            <a
              href="https://data.cityofnewyork.us/d/y5rm-wagw"
              rel="noreferrer"
              target="_blank"
            >
              NYC Parks Open Data ↗
            </a>
            <br />
            <a
              href="https://www.atlantaga.gov/government/departments/department-parks-recreation/office-of-recreation/aquatics"
              target="_blank"
              rel="noreferrer"
            >
              Atlanta Aquatics ↗
            </a>
            <br />
            <a
              href="https://www.openstreetmap.org/copyright"
              rel="noreferrer"
              target="_blank"
            >
              © OpenStreetMap contributors (ODbL)
            </a>{' '}
            via{' '}
            <a
              href="https://download.geofabrik.de/north-america/us/"
              rel="noreferrer"
              target="_blank"
            >
              Geofabrik
            </a>
            <br />
            Approximate postal areas from{' '}
            <a
              href="https://www.geonames.org/"
              rel="noreferrer"
              target="_blank"
            >
              GeoNames (CC BY)
            </a>
            .<br />
            <a download href="/usPools.json">
              Download OSM listings
            </a>{' '}
            ·{' '}
            <a download href="/osmFacts.json">
              Download facility facts
            </a>{' '}
            ·{' '}
            <a
              href="https://opendatacommons.org/licenses/odbl/1-0/"
              target="_blank"
              rel="noreferrer"
            >
              ODbL 1.0
            </a>
            <br />
            Demo listings are simulated. Photos are illustrative.
          </p>
        </div>
      </div>

      <div
        style={{
          borderTop: '1px solid var(--border)',
          paddingTop: 24,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          textAlign: 'left',
          gap: 12,
        }}
      >
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          © 2026 PoolFinder · <a href="/photo-credits.html">Photo credits</a>
        </p>
        <p>We record page paths and IP addresses for 30 days.</p>
        <p className="accuracy-note">
          Proudly built as a student-led initiative. While we strive for
          accuracy, some information may be incomplete or outdated. Found an
          error? Use our{' '}
          <Link to="/contact?category=listing">correction tools</Link> to help
          us improve.
        </p>
      </div>
    </div>
  </footer>
);

export default Footer;
