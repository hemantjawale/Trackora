'use client';

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  MapPin,
  Navigation,
  Package,
  Radio,
  Truck,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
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

  const isFailed = data.currentStatus === 'FAILED_RETRY_RETURNED';
  const currentStepIndex = SHIPMENT_STATUS_ORDER.indexOf(data.currentStatus);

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
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                isFailed
                  ? 'bg-destructive/15 text-destructive'
                  : data.currentStatus === 'DELIVERED'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    : 'bg-primary/10 text-primary'
              }`}
            >
              {SHIPMENT_STATUS_LABELS[data.currentStatus]}
            </span>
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

      {/* 6-step lifecycle progress bar (or failed alert) */}
      <div className="mt-8 rounded-xl border bg-card p-6">
        {isFailed ? (
          <div className="flex items-center gap-3 text-destructive">
            <AlertTriangle className="size-5 shrink-0" />
            <div>
              <p className="font-semibold">Delivery Exception — Retry / Return Scheduled</p>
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

        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Navigation className="size-4" />
            Live Courier GPS
          </div>
          {data.assignedAgent?.currentLat != null && data.assignedAgent?.currentLng != null ? (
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
              {data.assignedAgent
                ? `Assigned to ${data.assignedAgent.user.name} (GPS standby)`
                : 'Awaiting agent assignment'}
            </p>
          )}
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
        <div className="mt-5 space-y-5">
          {data.events.map((ev) => (
            <div key={ev.id} className="relative flex gap-4 border-l-2 border-border pl-5 pb-1">
              <span className="absolute -left-[7px] top-1 size-3 rounded-full bg-primary" />
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-sm">
                    {SHIPMENT_STATUS_LABELS[ev.status]}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(ev.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground flex items-center gap-1.5">
                  <MapPin className="size-3.5 shrink-0" />
                  {ev.location}
                </p>
                {ev.remarks && <p className="mt-1 text-xs text-muted-foreground">{ev.remarks}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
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
