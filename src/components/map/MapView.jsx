import L from 'leaflet';
import { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { useNavigate } from 'react-router-dom';
import 'leaflet/dist/leaflet.css';
import PropTypes from 'prop-types';
import Badge from '../shared/Badge';
import StarRating from '../shared/StarRating';

function markerPrice(value) {
  const span = document.createElement('span');
  span.textContent = value.length > 16 ? value.slice(0, 15) + '…' : value;
  return span.innerHTML;
}

// Custom HTML marker maker
const makeIcon = (pool, isSelected) =>
  L.divIcon({
    className: isSelected ? 'selected-pool-marker' : '',
    html: `
      <div style="
        background: ${pool.color || '#00c4cc'};
        color: #fff;
        border-radius: 20px 20px 20px 4px;
        padding: 5px 9px;
        font-family: 'Inter', sans-serif;
        font-size: 11px;
        font-weight: 700;
        white-space: nowrap;
        box-shadow: ${isSelected ? '0 0 16px ' + (pool.color || '#00c4cc') : '0 3px 14px rgba(0,0,0,0.5)'};
        border: ${isSelected ? '2px solid #fff' : '2px solid rgba(255,255,255,0.25)'};
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1px;
        cursor: pointer;
        transform: ${isSelected ? 'scale(1.1)' : 'scale(1)'};
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      ">
        <span>${markerPrice(pool.priceDisplay)}</span>
        <span style="opacity:0.85; font-size:9px;">${'★'.repeat(Math.round(pool.rating))} ${pool.type.split(' ')[0]}</span>
      </div>`,
    iconSize: [90, 42],
    iconAnchor: [4, 42],
    popupAnchor: [41, -46],
  });

// Component to fit bounds to all pool markers when the search list changes
const FitMapToPools = ({ poolList, selectedId }) => {
  const map = useMap();
  useEffect(() => {
    const selected = poolList.find((pool) => pool.id === selectedId);
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker && layer.options.poolId !== selectedId)
        layer.closePopup();
    });
    if (selected) {
      map.setView([selected.lat, selected.lng], 15);
      return;
    }
    if (poolList.length > 0) {
      const bounds = poolList.map((p) => [p.lat, p.lng]);
      // If only one pool, set map center directly to avoid extreme zoom in
      if (bounds.length === 1) {
        map.setView(bounds[0], 13);
      } else {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
      }
    }
  }, [poolList, selectedId, map]);
  return null;
};
FitMapToPools.propTypes = {
  selectedId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  poolList: PropTypes.array.isRequired,
};

const MapView = ({ selectedId, onSelect, poolList = [] }) => {
  const navigate = useNavigate();
  const [consent, setConsent] = useState(false);

  const selected = poolList.find((pool) => pool.id === selectedId);
  if (!consent)
    return (
      <div className="map-consent">
        <div>
          <h2>Load the interactive map?</h2>
          <p>
            OpenStreetMap receives your IP address and the map area you view.
            You can keep browsing the pool list without loading tiles.
          </p>
          <button className="btn btn-primary" onClick={() => setConsent(true)}>
            Load map
          </button>
        </div>
      </div>
    );
  return (
    <MapContainer
      center={selected ? [selected.lat, selected.lng] : [20, 0]}
      zoom={selected ? 15 : 2}
      style={{ width: '100%', height: '100%', borderRadius: 'inherit' }}
      zoomControl={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
        updateWhenIdle
        updateWhenZooming={false}
      />

      {poolList.map((pool) => (
        <Marker
          key={pool.id}
          title={pool.name}
          alt={pool.name}
          poolId={pool.id}
          zIndexOffset={pool.id === selectedId ? 1000 : 0}
          position={[pool.lat, pool.lng]}
          icon={makeIcon(pool, pool.id === selectedId)}
          eventHandlers={{
            click: () => onSelect && onSelect(pool.id),
          }}
        >
          <Popup>
            <div style={{ minWidth: 200 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 6,
                }}
              >
                <Badge type={pool.type} />
                <span
                  style={{
                    fontSize: '0.72rem',
                    color: pool.isOpenNow ? '#22d37a' : '#f06060',
                    fontWeight: 700,
                  }}
                >
                  {pool.example ? 'Demo' : (pool.features[0] ?? 'Check access')}
                </span>
              </div>
              <h3
                style={{
                  fontFamily: 'Outfit, sans-serif',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  color: '#e8f0fe',
                  marginBottom: 4,
                }}
              >
                {pool.name}
              </h3>
              <StarRating rating={pool.rating} size="sm" />
              <p
                style={{
                  fontSize: '0.78rem',
                  color: '#8ba4c8',
                  margin: '6px 0',
                }}
              >
                {pool.address}
              </p>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 10,
                }}
              >
                <span
                  style={{
                    fontWeight: 700,
                    color: '#00c4cc',
                    fontSize: '0.9rem',
                  }}
                >
                  {pool.priceDisplay}
                </span>
                <button
                  onClick={() => navigate(`/pool/${pool.id}`)}
                  style={{
                    background: 'linear-gradient(135deg, #00c4cc, #1a78ff)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 20,
                    padding: '5px 12px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  View →
                </button>
              </div>
            </div>
          </Popup>
        </Marker>
      ))}

      {/* Auto zoom/pan map to match pools when they search a new location */}
      <FitMapToPools poolList={poolList} selectedId={selectedId} />
    </MapContainer>
  );
};

MapView.propTypes = {
  selectedId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onSelect: PropTypes.func,
  poolList: PropTypes.array,
};
export default MapView;
