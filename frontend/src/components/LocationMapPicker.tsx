import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, MapPin, AlertTriangle } from 'lucide-react';
import { Button } from './ui';

interface LocationMapPickerProps {
  latitude?: number | null;
  longitude?: number | null;
  accuracyMeters?: number | null;
  interactive?: boolean;
  autoRequestOnMount?: boolean;
  height?: number;
  onLocationChange?: (coords: {
    latitude: number;
    longitude: number;
    accuracyMeters?: number;
    capturedAt: string;
    reverseAddress?: {
      displayName?: string;
      road?: string;
      area?: string;
      city?: string;
      postcode?: string;
    };
  }) => void;
}

const DEFAULT_CENTER: [number, number] = [23.2324, 87.0716]; // Bankura fallback

const PIN_ICON = L.divIcon({
  className: 'aquago-map-pin',
  html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#0284c7;border:3px solid #ffffff;transform:rotate(-45deg);box-shadow:0 4px 12px rgba(2,132,199,0.45);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:50%;background:#ffffff;transform:rotate(45deg);"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

let lastNominatimCall = 0;

async function reverseGeocode(lat: number, lng: number) {
  const now = Date.now();
  if (now - lastNominatimCall < 1000) {
    return undefined;
  }
  lastNominatimCall = now;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
      {
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!res.ok) return undefined;
    const data = await res.json();
    const addr = data?.address || {};
    return {
      displayName: data?.display_name as string | undefined,
      road: (addr.road || addr.neighbourhood || addr.suburb) as string | undefined,
      area: (addr.suburb || addr.village || addr.town || addr.county) as string | undefined,
      city: (addr.city || addr.town || addr.state_district) as string | undefined,
      postcode: addr.postcode as string | undefined,
    };
  } catch {
    return undefined;
  }
}

export default function LocationMapPicker({
  latitude,
  longitude,
  accuracyMeters,
  interactive = true,
  autoRequestOnMount = false,
  height = 220,
  onLocationChange,
}: LocationMapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const autoRequestedRef = useRef(false);

  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const hasCoords =
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude);

  const centerLat = hasCoords ? (latitude as number) : DEFAULT_CENTER[0];
  const centerLng = hasCoords ? (longitude as number) : DEFAULT_CENTER[1];

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [centerLat, centerLng],
      zoom: hasCoords ? 16 : 13,
      dragging: interactive,
      scrollWheelZoom: false,
      touchZoom: interactive,
      zoomControl: interactive,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([centerLat, centerLng], {
      icon: PIN_ICON,
      draggable: interactive,
    }).addTo(map);

    if (interactive) {
      marker.on('dragend', async () => {
        const pos = marker.getLatLng();
        const rev = await reverseGeocode(pos.lat, pos.lng);
        onLocationChange?.({
          latitude: Number(pos.lat.toFixed(6)),
          longitude: Number(pos.lng.toFixed(6)),
          capturedAt: new Date().toISOString(),
          reverseAddress: rev,
        });
      });

      map.on('click', async (e: L.LeafletMouseEvent) => {
        marker.setLatLng(e.latlng);
        const rev = await reverseGeocode(e.latlng.lat, e.latlng.lng);
        onLocationChange?.({
          latitude: Number(e.latlng.lat.toFixed(6)),
          longitude: Number(e.latlng.lng.toFixed(6)),
          capturedAt: new Date().toISOString(),
          reverseAddress: rev,
        });
      });
    }

    mapInstanceRef.current = map;
    markerRef.current = marker;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    ro?.observe(container);

    return () => {
      clearTimeout(timer);
      ro?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapInstanceRef.current || !markerRef.current || !hasCoords) return;
    const lat = latitude as number;
    const lng = longitude as number;
    markerRef.current.setLatLng([lat, lng]);
    mapInstanceRef.current.setView([lat, lng], 16, { animate: true });
  }, [latitude, longitude, hasCoords]);

  const requestBrowserLocation = () => {
    setGeoError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Browser geolocation is not supported. Drag the map pin or enter your address manually.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc = Math.round(pos.coords.accuracy);
        const rev = await reverseGeocode(lat, lng);
        setLocating(false);
        onLocationChange?.({
          latitude: lat,
          longitude: lng,
          accuracyMeters: acc,
          capturedAt: new Date().toISOString(),
          reverseAddress: rev,
        });
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Location permission denied. Drag the pin on the map or enter your address below.');
        } else if (err.code === err.TIMEOUT) {
          setGeoError('Location request timed out. You can drag the pin on the map or retry.');
        } else {
          setGeoError('Could not detect GPS location. Drag the map pin or type your address manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  useEffect(() => {
    if (autoRequestOnMount && !hasCoords && !autoRequestedRef.current) {
      autoRequestedRef.current = true;
      requestBrowserLocation();
    }
  }, [autoRequestOnMount, hasCoords]);

  return (
    <div className="location-map-widget">
      {interactive && (
        <div className="location-map-toolbar">
          <div className="location-coords-badge">
            <MapPin size={15} />
            {hasCoords ? (
              <span>
                Pin: {latitude?.toFixed(4)}, {longitude?.toFixed(4)}
                {typeof accuracyMeters === 'number' ? ` (±${Math.round(accuracyMeters)}m)` : ''}
              </span>
            ) : (
              <span>Tap map or drag pin to set delivery location</span>
            )}
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="location-gps-btn"
            onClick={requestBrowserLocation}
            loading={locating}
            leftIcon={<Crosshair size={15} />}
          >
            {locating ? 'Locating…' : 'Update my location'}
          </Button>
        </div>
      )}

      {geoError && (
        <div className="location-geo-alert" role="status">
          <AlertTriangle size={15} />
          <span>{geoError}</span>
        </div>
      )}

      <div
        ref={mapContainerRef}
        className="location-leaflet-canvas"
        style={{ height: `${height}px`, width: '100%' }}
      />
    </div>
  );
}
