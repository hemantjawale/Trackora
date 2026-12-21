'use client';

import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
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
  const [selectedAddress, setSelectedAddress] = useState(initialAddress);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 19.076,
    lng: 72.8777,
  });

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
        setCoords({ lat: Number(data[0].lat), lng: Number(data[0].lon) });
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
        setCoords({ lat, lng });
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

  const delta = 0.02;
  const bbox = `${coords.lng - delta},${coords.lat - delta},${coords.lng + delta},${coords.lat + delta}`;
  const mapEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    bbox,
  )}&layer=mapnik&marker=${coords.lat},${coords.lng}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-2xl rounded-2xl border bg-card p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2">
            <MapPin className="size-4 text-primary" />
            {title}
          </h2>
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
          <div className="max-h-32 overflow-y-auto rounded-lg border divide-y text-xs">
            {results.map((item) => (
              <button
                key={item.place_id}
                type="button"
                onClick={() => {
                  setCoords({ lat: Number(item.lat), lng: Number(item.lon) });
                  setSelectedAddress(item.display_name);
                }}
                className="w-full px-3 py-2 text-left hover:bg-muted transition-colors"
              >
                {item.display_name}
              </button>
            ))}
          </div>
        )}

        <div className="overflow-hidden rounded-xl border bg-muted">
          <iframe
            title="OpenStreetMap Location Preview"
            src={mapEmbedUrl}
            className="h-60 w-full border-0"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Selected Address</label>
          <input
            type="text"
            value={selectedAddress}
            onChange={(e) => setSelectedAddress(e.target.value)}
            placeholder="Selected or custom address..."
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
            onClick={() => {
              const finalVal = selectedAddress.trim() || query.trim();
              if (!finalVal) {
                toast.error('Please search, pick a location, or enter an address');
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
