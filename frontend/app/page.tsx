'use client';

import { ArrowRight, MapPin, PackageCheck, QrCode, Route, Search, Shield } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';

export default function HomePage() {
  const [trackingId, setTrackingId] = useState('');
  const router = useRouter();

  const handleTrack = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = trackingId.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/track/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20">
      <section className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border bg-muted/60 px-3.5 py-1 text-xs font-medium text-muted-foreground">
          Multi-Tenant Courier Operations & Live Tracking
        </span>
        <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">
          Track every parcel from hub dispatch to doorstep proof.
        </h1>
        <p className="mt-4 text-base text-muted-foreground sm:text-lg">
          Enter your Trackora tracking ID below for live status updates, hub transit history,
          estimated delivery time, and real-time courier GPS coordinates.
        </p>

        <form onSubmit={handleTrack} className="mt-8 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={trackingId}
              onChange={(e) => setTrackingId(e.target.value)}
              placeholder="Enter Tracking ID (e.g. TRK-DEMO-1001)"
              className="h-12 w-full rounded-lg border bg-background pl-10 pr-4 text-sm outline-none ring-ring/50 focus:ring-2"
            />
          </div>
          <Button type="submit" size="lg" className="h-12 px-6">
            Track Shipment
            <ArrowRight className="ml-2 size-4" />
          </Button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
          <span>Try demo tracking ID:</span>
          <button
            type="button"
            onClick={() => router.push('/track/TRK-DEMO-1001')}
            className="rounded-md border bg-muted px-2.5 py-1 font-mono font-medium text-foreground hover:bg-muted/80"
          >
            TRK-DEMO-1001
          </button>
        </div>
      </section>

      <section className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-6">
          <Shield className="size-6 text-primary" />
          <h3 className="mt-4 font-semibold">Tenant Isolation</h3>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Strict PostgreSQL tenant scoping across courier companies, hubs, agents, and shipments.
          </p>
        </div>
        <div className="rounded-xl border bg-card p-6">
          <Route className="size-6 text-primary" />
          <h3 className="mt-4 font-semibold">Hub Route Optimization</h3>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Shortest-path hub routing with automated delivery ETA prediction.
          </p>
        </div>
        <div className="rounded-xl border bg-card p-6">
          <MapPin className="size-6 text-primary" />
          <h3 className="mt-4 font-semibold">Live GPS Stream</h3>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Real-time SSE tracking updates with delivery agent GPS coordinates.
          </p>
        </div>
        <div className="rounded-xl border bg-card p-6">
          <QrCode className="size-6 text-primary" />
          <h3 className="mt-4 font-semibold">QR & Proof of Delivery</h3>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Instant QR shipment labels and secure image/PDF proof of delivery uploads.
          </p>
        </div>
      </section>

      <section className="mt-14 rounded-2xl border bg-muted/40 p-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <PackageCheck className="size-5 text-primary" />
            Operate a courier company on Trackora?
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Onboard your courier tenant in seconds or sign in as Super Admin, Courier Admin, or Delivery Agent.
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/login">
            <Button variant="outline">Sign in</Button>
          </Link>
          <Link href="/register">
            <Button>Register Courier</Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
