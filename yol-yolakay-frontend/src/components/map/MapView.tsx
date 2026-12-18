import React, { useEffect, useRef, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMapEvents,
  useMap,
  ZoomControl,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Coordinates } from '../../types';

// Detect dark mode from document attribute (set by ThemeSwitcher)
function useIsDarkMap(): boolean {
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.getAttribute('data-theme') === 'dark' ||
    (document.documentElement.getAttribute('data-theme') === null &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
  );

  useEffect(() => {
    const observer = new MutationObserver(() => {
      const theme = document.documentElement.getAttribute('data-theme');
      setIsDark(
        theme === 'dark' ||
        (theme === null && window.matchMedia('(prefers-color-scheme: dark)').matches)
      );
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

const TILE_LIGHT = {
  url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
};
const TILE_DARK = {
  url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
};

// Fix leaflet default icon issue with webpack/vite
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Custom amber marker for start point
const startIcon = L.divIcon({
  className: '',
  html: `<div style="
    width: 32px; height: 32px;
    background: linear-gradient(135deg, #FFB020, #FF8C00);
    border-radius: 50% 50% 50% 0;
    transform: rotate(-45deg);
    border: 3px solid white;
    box-shadow: 0 4px 12px rgba(255,176,32,0.6);
  "></div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

// Custom navy marker for end point
const endIcon = L.divIcon({
  className: '',
  html: `<div style="
    width: 32px; height: 32px;
    background: linear-gradient(135deg, #101B33, #1A2D5A);
    border-radius: 50% 50% 50% 0;
    transform: rotate(-45deg);
    border: 3px solid white;
    box-shadow: 0 4px 12px rgba(16,27,51,0.6);
  "></div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

// Teal car icon for driver
const driverIcon = L.divIcon({
  className: '',
  html: `<div style="
    width: 36px; height: 36px;
    background: linear-gradient(135deg, #00C2A8, #0097B2);
    border-radius: 50%;
    border: 3px solid white;
    box-shadow: 0 4px 12px rgba(0,194,168,0.6);
    display: flex; align-items: center; justify-content: center;
    font-size: 18px;
  ">🚗</div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

interface MapClickHandlerProps {
  onMapClick?: (coords: Coordinates) => void;
}

const MapClickHandler: React.FC<MapClickHandlerProps> = ({ onMapClick }) => {
  useMapEvents({
    click(e) {
      if (onMapClick) {
        onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    },
  });
  return null;
};

interface FlyToProps {
  center: Coordinates;
  zoom: number;
}

const FlyTo: React.FC<FlyToProps> = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    map.flyTo([center.lat, center.lng], zoom, { animate: true, duration: 1 });
  }, [center.lat, center.lng, zoom, map]);
  return null;
};

interface FitBoundsProps {
  start?: Coordinates;
  end?: Coordinates;
}

const FitBounds: React.FC<FitBoundsProps> = ({ start, end }) => {
  const map = useMap();
  const { lat: startLat, lng: startLng } = start ?? {};
  const { lat: endLat, lng: endLng } = end ?? {};
  useEffect(() => {
    if (startLat == null || startLng == null || endLat == null || endLng == null) return;
    const bounds = L.latLngBounds([startLat, startLng], [endLat, endLng]);
    map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15, animate: true });
  }, [startLat, startLng, endLat, endLng, map]);
  return null;
};

interface MapViewProps {
  startLocation?: Coordinates;
  endLocation?: Coordinates;
  driverLocation?: Coordinates;
  driverTarget?: 'start' | 'end';
  onMapClick?: (coords: Coordinates) => void;
  height?: string;
  center?: Coordinates;
  zoom?: number;
  scrollWheelZoom?: boolean;
  unavailableLabel?: string;
}

// Default center: Tashkent
const DEFAULT_CENTER: Coordinates = { lat: 41.2995, lng: 69.2401 };

export const MapView: React.FC<MapViewProps> = React.memo(({
  startLocation,
  endLocation,
  driverLocation,
  driverTarget = 'start',
  onMapClick,
  height = '100%',
  center,
  zoom = 13,
  scrollWheelZoom = true,
  unavailableLabel,
}) => {
  const mapCenter = center || startLocation || DEFAULT_CENTER;
  const isDark = useIsDarkMap();
  const tile = isDark ? TILE_DARK : TILE_LIGHT;
  const loadedSource = useRef<string | null>(null);
  const [unavailableSource, setUnavailableSource] = useState<string | null>(null);

  return (
    <div style={{ height, width: '100%' }} className="relative rounded-2xl overflow-hidden">
      <MapContainer
        center={[mapCenter.lat, mapCenter.lng]}
        zoom={zoom}
        style={{ height: '100%', width: '100%' }}
        zoomControl={false}
        scrollWheelZoom={scrollWheelZoom}
      >
        <ZoomControl position='bottomright' />
        <TileLayer
          key={isDark ? 'dark' : 'light'}
          url={tile.url}
          attribution={tile.attribution}
          eventHandlers={unavailableLabel ? {
            tileload: () => {
              loadedSource.current = tile.url;
              setUnavailableSource(null);
            },
            load: () => {
              if (loadedSource.current !== tile.url) setUnavailableSource(tile.url);
            },
          } : undefined}
        />

        {onMapClick && <MapClickHandler onMapClick={onMapClick} />}

        {center && !(startLocation && endLocation) && <FlyTo center={center} zoom={zoom} />}

        {startLocation && endLocation && (
          <FitBounds start={startLocation} end={endLocation} />
        )}

        {/* Outer glowing casing for route line */}
        {startLocation && endLocation && (
          <>
            <Polyline
              positions={[
                [startLocation.lat, startLocation.lng],
                [endLocation.lat, endLocation.lng],
              ]}
              pathOptions={{ color: '#ff6b1a', weight: 7, opacity: 0.35 }}
            />
            <Polyline
              positions={[
                [startLocation.lat, startLocation.lng],
                [endLocation.lat, endLocation.lng],
              ]}
              pathOptions={{ color: '#ff6b1a', weight: 4, opacity: 0.9, dashArray: '10, 8' }}
            />
          </>
        )}

        {/* Route line between driver and target point */}
        {(() => {
          const targetPoint = driverTarget === 'end' ? (endLocation || startLocation) : (startLocation || endLocation);
          if (!driverLocation || !targetPoint) return null;
          return (
            <>
              <Polyline
                positions={[
                  [driverLocation.lat, driverLocation.lng],
                  [targetPoint.lat, targetPoint.lng],
                ]}
                pathOptions={{ color: '#10b981', weight: 6, opacity: 0.3 }}
              />
              <Polyline
                positions={[
                  [driverLocation.lat, driverLocation.lng],
                  [targetPoint.lat, targetPoint.lng],
                ]}
                pathOptions={{ color: '#10b981', weight: 3, opacity: 0.95, dashArray: '5, 6' }}
              />
            </>
          );
        })()}

        {startLocation && (
          <Marker
            position={[startLocation.lat, startLocation.lng]}
            icon={startIcon}
          >
            <Popup>
              <div className="text-sm font-medium">Boshlash nuqtasi</div>
            </Popup>
          </Marker>
        )}

        {endLocation && (
          <Marker
            position={[endLocation.lat, endLocation.lng]}
            icon={endIcon}
          >
            <Popup>
              <div className="text-sm font-medium">Tugash nuqtasi</div>
            </Popup>
          </Marker>
        )}

        {driverLocation && (
          <Marker
            position={[driverLocation.lat, driverLocation.lng]}
            icon={driverIcon}
          >
            <Popup>
              <div className="text-sm font-medium">Haydovchi</div>
            </Popup>
          </Marker>
        )}
      </MapContainer>
      {unavailableLabel && unavailableSource === tile.url && (
        <div className="planner-map-fallback" role="status">{unavailableLabel}</div>
      )}
    </div>
  );
});

MapView.displayName = 'MapView';

export default MapView;




