'use client';

import 'leaflet/dist/leaflet.css';
import type L from 'leaflet';
import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

interface AddressPickerModalProps {
  open: boolean;
  title: string;
  initialAddress?: string;
  onClose: () => void;
  onSelect: (address: string) => void;
}

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

export async function reverseGeocodeCoords(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) throw new Error('Reverse geocode failed');
    const data = (await res.json()) as { display_name?: string };
    return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  } catch {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
}

export function AddressPickerModal({
  open,
  title,
  initialAddress = '',
  onClose,
  onSelect,
}: AddressPickerModalProps) {
  const [query, setQuery] = useState(initialAddress);
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [resolvingPin, setResolvingPin] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState(initialAddress);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 19.076,
    lng: 72.8777,
  });

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!open || !mapContainerRef.current) return;

    let cancelled = false;

    void import('leaflet').then((leaflet) => {
      if (cancelled || !mapContainerRef.current) return;

      const map = leaflet.map(mapContainerRef.current, {
        center: [coords.lat, coords.lng],
        zoom: 12,
      });

      leaflet
        .tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        })
        .addTo(map);

      const pinIcon = leaflet.divIcon({
        className: 'trackora-map-pin',
        html: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42" style="filter:drop-shadow(0 3px 5px rgba(0,0,0,0.35));"><path d="M16 0C7.163 0 0 7.163 0 16c0 11.2 16 26 16 26s16-14.8 16-26C32 7.163 24.837 0 16 0z" fill="#EA4335"/><circle cx="16" cy="15.5" r="6" fill="#FFFFFF"/></svg>`,
        iconSize: [32, 42],
        iconAnchor: [16, 42],
      });

      const marker = leaflet
        .marker([coords.lat, coords.lng], { icon: pinIcon })
        .addTo(map);

      map.on('click', async (event: L.LeafletMouseEvent) => {
        const { lat, lng } = event.latlng;
        marker.setLatLng([lat, lng]);
        setCoords({ lat, lng });
        setResolvingPin(true);
        const resolved = await reverseGeocodeCoords(lat, lng);
        if (!cancelled) {
          setSelectedAddress(resolved);
          setResolvingPin(false);
        }
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;

      setTimeout(() => {
        map.invalidateSize();
      }, 100);
    });

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
    // Initialize map on modal open; subsequent moves use mapInstanceRef/markerRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const movePinTo = (lat: number, lng: number, zoom = 14) => {
    setCoords({ lat, lng });
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    }
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([lat, lng], zoom, { animate: true });
    }
  };

  if (!open) return null;

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(
          query.trim(),
        )}`,
        { headers: { Accept: 'application/json' } },
      );
      const data = (await res.json()) as NominatimResult[];
      setResults(data);
      if (data[0]) {
        const lat = Number(data[0].lat);
        const lng = Number(data[0].lon);
        movePinTo(lat, lng, 14);
        setSelectedAddress(data[0].display_name);
      } else {
        toast.info('No matching places found; try a broader city or area');
      }
    } catch {
      toast.error('Map search failed. Check your internet connection.');
    } finally {
      setSearching(false);
    }
  };

  const handleUseLiveLocation = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      toast.error('Geolocation is not supported in this browser');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        movePinTo(lat, lng, 15);
        const resolved = await reverseGeocodeCoords(lat, lng);
        setSelectedAddress(resolved);
        setQuery(resolved);
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast.error('Unable to access live location. Please allow location permission.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-2xl rounded-2xl border bg-card p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold flex items-center gap-2">
              <MapPin className="size-4 text-primary" />
              {title}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Click anywhere on the map to drop the pin, search, or use live location.
            </p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search street, landmark, or city..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm"
            />
          </div>
          <Button type="submit" size="sm" variant="outline" disabled={searching}>
            {searching ? 'Searching...' : 'Search'}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleUseLiveLocation}
            disabled={locating}
          >
            <LocateFixed className="mr-1.5 size-4" />
            {locating ? 'Locating...' : 'Live Location'}
          </Button>
        </form>

        {results.length > 0 && (
          <div className="max-h-28 overflow-y-auto rounded-lg border divide-y text-xs">
            {results.map((item) => (
              <button
                key={item.place_id}
                type="button"
                onClick={() => {
                  movePinTo(Number(item.lat), Number(item.lon), 15);
                  setSelectedAddress(item.display_name);
                }}
                className="w-full px-3 py-2 text-left hover:bg-muted transition-colors"
              >
                {item.display_name}
              </button>
            ))}
          </div>
        )}

        <div className="relative overflow-hidden rounded-xl border bg-muted">
          <div ref={mapContainerRef} className="h-64 w-full cursor-crosshair" />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <label className="font-medium">
              {resolvingPin ? 'Resolving address from pin...' : 'Selected Address'}
            </label>
            <span className="font-mono">
              {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
            </span>
          </div>
          <input
            type="text"
            value={selectedAddress}
            onChange={(e) => setSelectedAddress(e.target.value)}
            placeholder="Click on map or search to fill address..."
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={resolvingPin}
            onClick={() => {
              const finalVal = selectedAddress.trim() || query.trim();
              if (!finalVal) {
                toast.error('Please click on the map, search, or enter an address');
                return;
              }
              onSelect(finalVal);
              onClose();
            }}
          >
            Use This Address
          </Button>
        </div>
      </div>
    </div>
  );
}
