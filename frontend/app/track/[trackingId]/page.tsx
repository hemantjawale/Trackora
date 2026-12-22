'use client';

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  MapPin,
  Navigation,
  Package,
  Radio,
  Truck,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { API_BASE_URL, apiFetch } from '@/lib/api';
import {
  SHIPMENT_STATUS_LABELS,
  SHIPMENT_STATUS_ORDER,
  type PublicTrackingData,
} from '@/lib/types';

function TrackingContent() {
  const params = useParams<{ trackingId: string }>();
  const trackingId = decodeURIComponent(params.trackingId || '').toUpperCase();

  const [data, setData] = useState<PublicTrackingData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [liveConnected, setLiveConnected] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  useEffect(() => {
    if (!trackingId) return;

    let active = true;

    apiFetch<PublicTrackingData>(`/api/track/${encodeURIComponent(trackingId)}`, {
      skipAuth: true,
    })
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const source = new EventSource(
      `${API_BASE_URL}/api/track/${encodeURIComponent(trackingId)}/stream`,
    );

    source.onopen = () => {
      if (active) setLiveConnected(true);
    };
    source.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as PublicTrackingData;
        if (active) {
          setData(parsed);
          setError(null);
        }
      } catch {
        // ignore malformed frames
      }
    };
    source.onerror = () => {
      if (active) setLiveConnected(false);
    };

    return () => {
      active = false;
      source.close();
    };
  }, [trackingId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-muted-foreground">
        Loading tracking details for <span className="font-mono font-semibold">{trackingId}</span>...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertTriangle className="mx-auto size-10 text-destructive" />
        <h1 className="mt-4 text-2xl font-bold">Shipment Not Found</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error || 'Unable to locate shipment.'}</p>
        <Link href="/" className="mt-6 inline-block">
          <Button variant="outline">
            <ArrowLeft className="mr-2 size-4" />
            Back to Search
          </Button>
        </Link>
      </div>
    );
  }

  const isException =
    data.currentStatus === 'FAILED' ||
    data.currentStatus === 'RETRY' ||
    data.currentStatus === 'RETURNED';
  const currentStepIndex = SHIPMENT_STATUS_ORDER.indexOf(data.currentStatus);

  const isOutForDelivery = data.currentStatus === 'OUT_FOR_DELIVERY';
  const eventWithCoords = data.events.find((e) => e.latitude != null && e.longitude != null);
  const mapCoords =
    isOutForDelivery &&
    data.assignedAgent?.currentLat != null &&
    data.assignedAgent?.currentLng != null
      ? {
          lat: data.assignedAgent.currentLat,
          lng: data.assignedAgent.currentLng,
          label: `Courier ${data.assignedAgent.user.name} (${data.assignedAgent.vehicleType})`,
        }
      : data.currentHub?.latitude != null && data.currentHub?.longitude != null
        ? {
            lat: data.currentHub.latitude,
            lng: data.currentHub.longitude,
            label: `${data.currentHub.name} (${data.currentHub.city})`,
          }
        : eventWithCoords
          ? {
              lat: eventWithCoords.latitude!,
              lng: eventWithCoords.longitude!,
              label: eventWithCoords.location,
            }
          : data.destinationHub?.latitude != null && data.destinationHub?.longitude != null
            ? {
                lat: data.destinationHub.latitude,
                lng: data.destinationHub.longitude,
                label: `${data.destinationHub.name} (${data.destinationHub.city})`,
              }
            : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Track another shipment
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-bold sm:text-3xl">{data.trackingId}</h1>
            <StatusBadge status={data.currentStatus} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Carrier: <span className="font-medium text-foreground">{data.tenant.name}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs">
          <Radio className={`size-3.5 ${liveConnected ? 'text-emerald-500 animate-pulse' : 'text-muted-foreground'}`} />
          <span>{liveConnected ? 'Live Stream Active' : 'Polling Standby'}</span>
        </div>
      </div>

      {/* 6-step lifecycle progress bar (or exception alert) */}
      <div className="mt-8 rounded-xl border bg-card p-6">
        {isException ? (
          <div className="flex items-center gap-3 text-destructive">
            <AlertTriangle className="size-5 shrink-0" />
            <div>
              <p className="font-semibold">
                {data.currentStatus === 'RETURNED'
                  ? 'Shipment Returned (Terminal)'
                  : data.currentStatus === 'RETRY'
                    ? 'Delivery Retry Scheduled'
                    : 'Delivery Attempt Failed'}
              </p>
              <p className="text-sm text-muted-foreground">
                Check the event timeline below for remarks from the courier team.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
            {SHIPMENT_STATUS_ORDER.map((step, idx) => {
              const reached = idx <= currentStepIndex;
              return (
                <div key={step} className="flex flex-col items-start gap-2">
                  <div
                    className={`h-1.5 w-full rounded-full ${
                      reached ? 'bg-primary' : 'bg-muted'
                    }`}
                  />
                  <div className="flex items-center gap-1.5 text-xs">
                    {reached ? (
                      <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
                    ) : (
                      <Clock className="size-3.5 shrink-0 text-muted-foreground" />
                    )}
                    <span className={reached ? 'font-medium text-foreground' : 'text-muted-foreground'}>
                      {SHIPMENT_STATUS_LABELS[step]}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Clock className="size-4" />
            Estimated Delivery
          </div>
          <p className="mt-2 text-lg font-semibold">
            {data.deliveredAt
              ? `Delivered ${new Date(data.deliveredAt).toLocaleString()}`
              : data.estimatedDeliveryAt
                ? new Date(data.estimatedDeliveryAt).toLocaleString()
                : 'Calculating...'}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Package className="size-4" />
            Hub Route
          </div>
          <p className="mt-2 text-sm font-medium">
            {data.originHub ? `${data.originHub.city} (${data.originHub.code})` : 'Origin'} →{' '}
            {data.destinationHub
              ? `${data.destinationHub.city} (${data.destinationHub.code})`
              : 'Destination'}
          </p>
          {data.currentHub && (
            <p className="mt-1 text-xs text-muted-foreground">
              Current Hub: {data.currentHub.name}
            </p>
          )}
        </div>

        <div className="rounded-xl border bg-card p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Navigation className="size-4" />
                Live Courier GPS
              </div>
              {mapCoords && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setMapOpen(true)}
                >
                  <MapPin className="mr-1 size-3.5 text-primary" />
                  See on Map
                </Button>
              )}
            </div>
            {isOutForDelivery &&
            data.assignedAgent?.currentLat != null &&
            data.assignedAgent?.currentLng != null ? (
              <div className="mt-2">
                <p className="font-mono text-sm font-semibold">
                  {data.assignedAgent.currentLat.toFixed(4)}, {data.assignedAgent.currentLng.toFixed(4)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Agent: {data.assignedAgent.user.name} ({data.assignedAgent.vehicleType})
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {data.currentStatus === 'DELIVERED'
                  ? 'Delivery completed — live GPS ended'
                  : data.currentStatus === 'RETURNED'
                    ? 'Shipment returned — live GPS ended'
                    : 'Live GPS is visible only when Out for Delivery'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Proof of Delivery */}
      {data.proofOfDeliveryUrl && (
        <div className="mt-6 rounded-xl border bg-card p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <FileCheck2 className="size-6 text-emerald-600" />
            <div>
              <p className="font-semibold">Proof of Delivery Uploaded</p>
              <p className="text-xs text-muted-foreground">Verified delivery artifact attached by courier</p>
            </div>
          </div>
          <a
            href={`${API_BASE_URL}${data.proofOfDeliveryUrl}`}
            target="_blank"
            rel="noreferrer"
          >
            <Button variant="outline" size="sm">
              View Proof
            </Button>
          </a>
        </div>
      )}

      {/* Event Timeline */}
      <div className="mt-6 rounded-xl border bg-card p-6">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Truck className="size-5 text-primary" />
          Shipment History ({data.events.length})
        </h2>
        <div className="relative mt-6 space-y-6">
          {data.events.length > 1 && (
            <div
              aria-hidden="true"
              className="absolute left-[15px] top-4 bottom-4 w-0.5 bg-gradient-to-b from-primary/60 via-border to-border/30"
            />
          )}
          {data.events.map((ev, idx) => {
            const isLatest = idx === 0;
            const isDelivered = ev.status === 'DELIVERED';
            const isException =
              ev.status === 'FAILED' || ev.status === 'RETRY' || ev.status === 'RETURNED';

            const dotClasses = isException
              ? 'border-destructive bg-destructive text-destructive-foreground ring-4 ring-destructive/15'
              : isDelivered
                ? 'border-emerald-600 bg-emerald-600 text-white ring-4 ring-emerald-500/20'
                : isLatest
                  ? 'border-primary bg-primary text-primary-foreground ring-4 ring-primary/20'
                  : 'border-border bg-background text-muted-foreground';

            return (
              <div key={ev.id} className="relative flex items-start gap-4 pl-1">
                <div
                  className={`relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-all ${dotClasses}`}
                >
                  {isException ? (
                    <AlertTriangle className="size-3.5" />
                  ) : isDelivered ? (
                    <CheckCircle2 className="size-3.5" />
                  ) : isLatest ? (
                    <Truck className="size-3.5" />
                  ) : (
                    <span className="size-2 rounded-full bg-current" />
                  )}
                </div>

                <div
                  className={`flex-1 rounded-xl border p-4 transition-colors ${
                    isLatest ? 'bg-muted/40 border-primary/30' : 'bg-card'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">
                        {SHIPMENT_STATUS_LABELS[ev.status]}
                      </span>
                      {ev.hub && (
                        <span className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                          {ev.hub.code}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(ev.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-muted-foreground flex items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0 text-primary/80" />
                    {ev.location}
                  </p>
                  {ev.remarks && (
                    <p className="mt-1 text-xs text-muted-foreground">{ev.remarks}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* See on Map Modal */}
      {mapOpen && mapCoords && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl border bg-card p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold flex items-center gap-2">
                  <MapPin className="size-4 text-primary" />
                  Live Shipment Location
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">{mapCoords.label}</p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setMapOpen(false)}>
                <X className="size-4" />
              </Button>
            </div>

            <div className="overflow-hidden rounded-xl border bg-muted">
              <iframe
                title="Shipment Location Map"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
                  `${mapCoords.lng - 0.025},${mapCoords.lat - 0.025},${mapCoords.lng + 0.025},${mapCoords.lat + 0.025}`,
                )}&layer=mapnik&marker=${mapCoords.lat},${mapCoords.lng}`}
                className="h-72 w-full border-0"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-mono">
                {mapCoords.lat.toFixed(5)}, {mapCoords.lng.toFixed(5)}
              </span>
              <a
                href={`https://www.openstreetmap.org/?mlat=${mapCoords.lat}&mlon=${mapCoords.lng}#map=15/${mapCoords.lat}/${mapCoords.lng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                Open in OpenStreetMap
                <ExternalLink className="size-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PublicTrackingPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-16 text-center text-muted-foreground">
          Loading tracking view...
        </div>
      }
    >
      <TrackingContent />
    </Suspense>
  );
}
