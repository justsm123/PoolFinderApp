import { regionCounts } from '../data/pools';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import lanes from '../photos/lanes.jpg';
import garden from '../photos/garden.jpg';
import coast from '../photos/coast.jpg';
import club from '../photos/club.jpg';
import water from '../swim.jpg';
import FeaturedPools from '../components/home/FeaturedPools';
import FilterBar from '../components/home/FilterBar';
import HeroSearch from '../components/home/HeroSearch';
import Footer from '../components/layout/Footer';
import Navbar from '../components/layout/Navbar';
import './Home.css';

const categories = [
  ['Public', lanes],
  ['Private Rental', garden],
  ['Hotel', coast],
  ['Community', water],
  ['Athletic Club', club],
];

export default function Home() {
  const navigate = useNavigate();
  return (
    <>
      <Navbar />
      <main className="page-wrapper home">
        <HeroSearch />
        <section className="container browse">
          <header>
            <div>
              <h2>Explore by pool type.</h2>
              <small>Photos are illustrative.</small>
            </div>
            <Link to="/search">
              View all pools <ArrowRight size={18} />
            </Link>
          </header>
          <div className="types">
            {categories.map(([label, image]) => (
              <Link
                key={label}
                to={'/search?type=' + encodeURIComponent(label)}
              >
                <img src={image} alt="" loading="lazy" decoding="async" />
                <span>
                  {label}
                  <ArrowUpRight size={20} />
                </span>
              </Link>
            ))}
          </div>
        </section>
        <section className="container by-state">
          <div>
            <h2>Browse by state</h2>
            <p>
              {regionCounts
                .reduce((sum, r) => sum + r.count, 0)
                .toLocaleString('en-US')}{' '}
              directory listings · Coverage varies by area
            </p>
          </div>
          <select
            aria-label="Browse by state"
            defaultValue=""
            onChange={(e) => navigate('/search?region=' + e.target.value)}
          >
            <option disabled value="">
              Choose a state or territory
            </option>
            {regionCounts.map(({ code, name, count }) => (
              <option key={code} value={code}>
                {name} ({count})
              </option>
            ))}
          </select>
        </section>
        <FilterBar />
        <FeaturedPools />
      </main>
      <Footer />
    </>
  );
}
