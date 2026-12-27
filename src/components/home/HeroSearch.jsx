import {
  MapPin,
  LocateFixed,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePoolSearchContext } from '../../context/PoolSearchContext';

import dusk from '../../photos/dusk.jpg';
import coast from '../../photos/coast.jpg';
import garden from '../../photos/garden.jpg';
const scenes = [dusk, coast, garden];
const HeroSearch = () => {
  const locationRequest = useRef(0);
  const dialog = useRef(null);
  const [geoError, setGeoError] = useState('');
  const [scene, setScene] = useState(0);
  const [query, setQuery] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const navigate = useNavigate();

  const { searchLocation, searchCoordinates, applyPreferences } =
    usePoolSearchContext();

  const handleSearch = (e) => {
    e.preventDefault();
    applyPreferences();
    searchLocation(query);
    navigate('/search', { state: { localSearch: true } });
  };

  const handleGeoSearch = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Location is unavailable. Search by city instead.');
      return;
    }
    const request = ++locationRequest.current;
    const isCurrent = () =>
      request === locationRequest.current && dialog.current?.open;
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!isCurrent()) return;
        const { latitude, longitude } = position.coords;
        applyPreferences();
        searchCoordinates(latitude, longitude, 'My Location');
        setGeoLoading(false);
        navigate('/search', { state: { nearby: true } });
      },
      (err) => {
        if (!isCurrent()) return;
        setGeoError(
          err.code === 1
            ? 'Permission denied. You can still search by city.'
            : 'Location unavailable. Search by city instead.',
        );
        setGeoLoading(false);
      },
      { timeout: 10000, maximumAge: 60000 },
    );
  };

  return (
    <section
      className="swim"
      style={{ '--scene': 'url(' + scenes[scene] + ')' }}
    >
      <div className="container">
        <h1>
          Find your
          <br />
          perfect pool.
        </h1>
        <p>Explore swimming pools across the United States.</p>
        <form role="search" onSubmit={handleSearch}>
          <MapPin size={23} />
          <input
            aria-label="Pool, city, state or ZIP"
            autoComplete="off"
            placeholder="Search by pool, city, state or ZIP"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button aria-label="Search">
            <Search size={20} />
            <span>Search</span>
          </button>
        </form>
        <button
          className="locate"
          onClick={() => dialog.current.showModal()}
          disabled={geoLoading}
        >
          <LocateFixed size={19} />
          {geoLoading ? 'Locating…' : 'Use my current location'}
        </button>
        <dialog
          className="location-options"
          ref={dialog}
          onClose={() => {
            locationRequest.current++;
            setGeoLoading(false);
            setGeoError('');
          }}
          aria-labelledby="location-title"
        >
          <h2 id="location-title">Find nearby pools</h2>
          <p>
            Use your device location once. PoolFinder calculates distances in
            this tab without saving or sending your coordinates. Your device may
            use a location service.
          </p>
          <button
            className="btn btn-primary"
            disabled={geoLoading}
            onClick={handleGeoSearch}
          >
            {geoLoading ? 'Locating…' : 'Sort by distance here'}
          </button>
          {geoError && <p role="alert">{geoError}</p>}
          <p>
            For areas outside our directory, open Google Maps. Google receives
            the search and your IP address and may use your location according
            to your permissions.
          </p>
          <a
            href="https://www.google.com/maps/search/?api=1&query=swimming+pools+near+me"
            target="_blank"
            rel="noreferrer"
          >
            Find pools on Google Maps ↗
          </a>
          <button className="dismiss" onClick={() => dialog.current.close()}>
            Cancel
          </button>
        </dialog>
        <div className="scenes" aria-label="Pool photos">
          <button
            aria-label="Previous photo"
            onClick={() => setScene((scene + 2) % 3)}
          >
            <ChevronLeft />
          </button>
          <span aria-live="polite">
            0{scene + 1} <i /> 03
          </span>
          <button
            aria-label="Next photo"
            onClick={() => setScene((scene + 1) % 3)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  );
};
export default HeroSearch;
