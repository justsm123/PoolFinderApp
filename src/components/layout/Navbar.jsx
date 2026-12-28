import { useAccount } from '../../context/Account';
import { Heart, Map, Menu, X, Waves } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { usePoolSearchContext } from '../../context/PoolSearchContext';

export function Brand() {
  return (
    <Link className="brand" to="/">
      <span>
        <Waves size={36} strokeWidth={2.8} />
      </span>
      PoolFinder
    </Link>
  );
}

export default function Navbar() {
  const { user } = useAccount();
  const [open, setOpen] = useState(false);
  const { favorites, bookings } = usePoolSearchContext();
  const count = favorites.length + bookings.length;
  return (
    <nav
      className="mast"
      aria-label="Main"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
    >
      <div className="container">
        <Brand />
        <div
          className={open ? 'links shown' : 'links'}
          onClick={() => setOpen(false)}
        >
          <NavLink to="/">Home</NavLink>
          <NavLink to="/search">Find Pools</NavLink>
          <NavLink to="/map">
            <Map size={18} />
            Map View
          </NavLink>
          <NavLink to="/submit-pool">List Your Pool</NavLink>
        </div>
        <div className="account-links">
          <NavLink className="oasis" aria-label="My Oasis" to="/my-oasis">
            <Heart size={18} />
            <span>My Oasis{count > 0 && ' ' + count}</span>
          </NavLink>
          <NavLink className="member-link" to="/account">
            {user ? 'Account' : 'Login'}
          </NavLink>
        </div>
        <button
          className="toggle"
          aria-label="Toggle menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </nav>
  );
}
