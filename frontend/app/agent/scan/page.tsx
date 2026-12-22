'use client';

import { ArrowLeft, Camera, MapPin, PackageCheck, QrCode, Search, Truck } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { SHIPMENT_STATUS_LABELS, type Shipment, type ShipmentStatus } from '@/lib/types';

const ParcelQrScanner = dynamic(
  () => import('@/components/parcel-qr-scanner').then((mod) => mod.ParcelQrScanner),
  { ssr: false },
);

interface LookupResponse {
  shipment: Shipment;
  validNextStatuses: ShipmentStatus[];
}

function extractTrackingIdFromScan(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  // 1. JSON payload {"trackingId": "TRK-..."}
  try {
    const parsed = JSON.parse(trimmed) as { trackingId?: string };
    if (parsed.trackingId && /^[A-Z0-9-]{4,60}$/i.test(parsed.trackingId.trim())) {
      return parsed.trackingId.trim().toUpperCase();
    }
  } catch {
    // not JSON
  }

  // 2. Public tracking URL e.g. http://localhost:3000/track/TRK-DEMO-1001
  try {
    const url = new URL(trimmed);
    const match = url.pathname.match(/\/track\/([^/?#]+)/i);
    if (match?.[1]) {
      const candidate = decodeURIComponent(match[1]).trim().toUpperCase();
      if (/^[A-Z0-9-]{4,60}$/.test(candidate)) {
        return candidate;
      }
    }
  } catch {
    // not a URL
  }

  // 3. Raw tracking ID
  const upper = trimmed.toUpperCase();
  if (/^[A-Z0-9-]{4,60}$/.test(upper)) {
    return upper;
  }

  return null;
}

export default function AgentScanPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [manualId, setManualId] = useState('');
  const [cameraOpen, setCameraOpen] = useState(true);
  const [lookingUp, setLookingUp] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LookupResponse | null>(null);
  const [locationInput, setLocationInput] = useState('');
  const [remarksInput, setRemarksInput] = useState('');

  useEffect(() => {
    if (
      !loading &&
      (!user || (user.role !== 'DELIVERY_AGENT' && user.role !== 'TENANT_ADMIN' && user.role !== 'SUPER_ADMIN'))
    ) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  const lookupTrackingId = useCallback(async (trackingId: string) => {
    setLookingUp(true);
    setError(null);
    try {
      const data = await apiFetch<LookupResponse>(
        `/api/shipments/lookup/${encodeURIComponent(trackingId)}`,
      );
      setResult(data);
      setLocationInput(data.shipment.currentHub?.city || data.shipment.recipientAddress);
      setManualId(data.shipment.trackingId);
    } catch (err) {
      setResult(null);
      const msg = err instanceof Error ? err.message : 'Shipment not found';
      setError(msg);
      toast.error(msg);
    } finally {
      setLookingUp(false);
    }
  }, []);

  const handleQrDetected = useCallback(
    (raw: string) => {
      setCameraOpen(false);
      const trackingId = extractTrackingIdFromScan(raw);
      if (!trackingId) {
        const msg = 'Invalid QR code: could not extract a valid tracking ID.';
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success(`Scanned ${trackingId}`);
      void lookupTrackingId(trackingId);
    },
    [lookupTrackingId],
  );

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trackingId = extractTrackingIdFromScan(manualId);
    if (!trackingId) {
      setError('Enter a valid tracking ID (e.g. TRK-DEMO-1001).');
      return;
    }
    void lookupTrackingId(trackingId);
  };

  const handleStatusAction = async (nextStatus: ShipmentStatus) => {
    if (!result) return;
    setUpdatingStatus(true);
    try {
      await apiFetch(`/api/shipments/${result.shipment.id}/status`, {
        method: 'POST',
        body: JSON.stringify({
          status: nextStatus,
          location: locationInput.trim() || result.shipment.recipientAddress,
          remarks: remarksInput.trim() || undefined,
        }),
      });
      toast.success(`Updated to ${SHIPMENT_STATUS_LABELS[nextStatus]}`);
      setRemarksInput('');
      await lookupTrackingId(result.shipment.trackingId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-muted-foreground">
        Loading parcel scanner...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/agent"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Back to Agent Portal
          </Link>
          <h1 className="mt-1 text-xl font-bold flex items-center gap-2">
            <QrCode className="size-5 text-primary" />
            Scan Parcel QR
          </h1>
        </div>
      </div>

      {/* Camera Scanner (client-only) */}
      {cameraOpen ? (
        <ParcelQrScanner
          onScanSuccess={handleQrDetected}
          onClose={() => setCameraOpen(false)}
        />
      ) : (
        <div className="flex items-center justify-between rounded-xl border bg-card p-4">
          <span className="text-sm text-muted-foreground">Camera closed</span>
          <Button type="button" size="sm" variant="outline" onClick={() => setCameraOpen(true)}>
            <Camera className="mr-1.5 size-4" />
            Open Camera
          </Button>
        </div>
      )}

      {/* Manual Fallback */}
      <form onSubmit={handleManualSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Manual Tracking ID (e.g. TRK-DEMO-1001)"
            value={manualId}
            onChange={(e) => setManualId(e.target.value)}
            className="h-10 w-full rounded-md border bg-background pl-9 pr-3 font-mono text-sm outline-none focus:ring-2 focus:ring-ring/50"
          />
        </div>
        <Button type="submit" disabled={lookingUp}>
          {lookingUp ? 'Looking up...' : 'Lookup'}
        </Button>
      </form>

      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Scanned Shipment Card */}
      {result && (
        <div className="rounded-xl border bg-card p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-lg font-bold">{result.shipment.trackingId}</p>
              <p className="text-sm font-medium mt-0.5">{result.shipment.recipientName}</p>
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                <MapPin className="size-3.5 shrink-0" />
                {result.shipment.recipientAddress}
              </p>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {SHIPMENT_STATUS_LABELS[result.shipment.currentStatus]}
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <input
              placeholder="Location"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
            <input
              placeholder="Remarks (optional)"
              value={remarksInput}
              onChange={(e) => setRemarksInput(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Truck className="size-3.5" />
              Valid Next Status Actions
            </p>
            {result.validNextStatuses.length === 0 ? (
              <p className="text-sm text-emerald-600 flex items-center gap-1.5 font-medium">
                <PackageCheck className="size-4" />
                Shipment is already in terminal state ({SHIPMENT_STATUS_LABELS[result.shipment.currentStatus]}).
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {result.validNextStatuses.map((nextStatus) => (
                  <Button
                    key={nextStatus}
                    size="sm"
                    disabled={updatingStatus}
                    onClick={() => void handleStatusAction(nextStatus)}
                  >
                    {SHIPMENT_STATUS_LABELS[nextStatus]}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
