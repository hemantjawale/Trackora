'use client';

import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  PackageCheck,
  QrCode,
  Radio,
  Route,
  Search,
  Shield,
  Truck,
} from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.4, ease: 'easeOut' as const },
};

const STATS = [
  { label: 'Shipments Tracked', value: '120K+' },
  { label: 'Active Courier Tenants', value: '85+' },
  { label: 'Connected Sorting Hubs', value: '340+' },
  { label: 'On-Time Delivery SLA', value: '99.4%' },
];

const FEATURES = [
  {
    icon: Shield,
    title: 'Multi-Tenant Isolation',
    desc: 'Strict PostgreSQL tenant scoping across courier companies, hubs, agents, and shipments.',
  },
  {
    icon: Route,
    title: 'Hub Route Optimization',
    desc: 'Dijkstra shortest-path hub routing with automated delivery ETA prediction.',
  },
  {
    icon: MapPin,
    title: 'Live GPS Stream',
    desc: 'Real-time SSE tracking updates with delivery agent GPS coordinates and map view.',
  },
  {
    icon: QrCode,
    title: 'QR & Proof of Delivery',
    desc: 'Printable QR parcel labels, camera scanning, and verified Proof of Delivery uploads.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Create & Label',
    desc: 'Book a shipment in the Courier Console with validated contacts, map/live address, and a printable QR label.',
  },
  {
    step: '02',
    title: 'Hub Sort & Optimize',
    desc: 'Automatic shortest-path hub routing calculates the fastest relay path and predicted delivery ETA.',
  },
  {
    step: '03',
    title: 'Live GPS Dispatch',
    desc: 'Delivery agents scan the parcel QR, update status in one tap, and stream live GPS coordinates.',
  },
  {
    step: '04',
    title: 'Verified Delivery',
    desc: 'Customers watch every milestone in real time until Proof of Delivery is uploaded at the doorstep.',
  },
];

const PREVIEW_TIMELINE = [
  {
    status: 'Out for Delivery',
    location: 'Koregaon Park, Pune',
    time: 'Today, 14:20',
    active: true,
    done: false,
  },
  {
    status: 'At Sorting Facility',
    location: 'Pune Sorting Hub (PNQ-HUB)',
    time: 'Today, 09:45',
    active: false,
    done: true,
  },
  {
    status: 'In Transit',
    location: 'Mumbai–Pune Expressway',
    time: 'Yesterday, 22:10',
    active: false,
    done: true,
  },
  {
    status: 'Created & Picked Up',
    location: 'Mumbai Central Hub (BOM-HUB)',
    time: 'Yesterday, 16:05',
    active: false,
    done: true,
  },
];

function formatTrackingIdInput(raw: string): string {
  const alnum = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!alnum) return '';

  const p1 = alnum.slice(0, 3);
  if (alnum.length <= 3) return p1;

  const rest = alnum.slice(3);
  // Support both TRK-YYMMDD-XXXXXXXX (6 digits + 8 hex = 17 alnum / 19 chars)
  // and TRK-DEMO-1001 (4 chars + 4 chars = 11 alnum / 13 chars)
  const midLen = /^\d{6}/.test(rest) ? 6 : 4;
  const p2 = rest.slice(0, midLen);
  if (rest.length <= midLen) return `${p1}-${p2}`;

  const maxSuffix = midLen === 6 ? 8 : 8;
  const p3 = rest.slice(midLen, midLen + maxSuffix);
  return `${p1}-${p2}-${p3}`;
}

export default function HomePage() {
  const [trackingId, setTrackingId] = useState('');
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const router = useRouter();

  const handleTrack = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = trackingId.trim().toUpperCase();
    if (!/^TRK-[A-Z0-9]{4,6}-[A-Z0-9]{4,8}$/.test(cleaned)) {
      setTrackingError(
        'Enter a valid tracking ID (e.g. TRK-DEMO-1001 or TRK-261222-A1B2C3D4).',
      );
      return;
    }
    setTrackingError(null);
    router.push(`/track/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="relative overflow-hidden">
      {/* Subtle monochrome grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] bg-[linear-gradient(to_right,oklch(0_0_0/0.04)_1px,transparent_1px),linear-gradient(to_bottom,oklch(0_0_0/0.04)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,oklch(1_0_0/0.05)_1px,transparent_1px),linear-gradient(to_bottom,oklch(1_0_0/0.05)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_at_top,black_40%,transparent_80%)]"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-22 space-y-24">
        {/* Hero Section */}
        <motion.section {...fadeUp} className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-xs">
            <span className="size-1.5 rounded-full bg-foreground animate-pulse" />
            Multi-Tenant Courier Operations & Real-Time Tracking
          </span>

          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl lg:leading-[1.08]">
            Track every parcel from hub dispatch to doorstep proof.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
            Enterprise-grade shipment visibility for courier companies and customers. Enter a
            tracking ID for live status timelines, hub routes, and courier GPS updates.
          </p>

          <form
            onSubmit={handleTrack}
            className="mt-9 flex flex-col gap-2 rounded-2xl border bg-card p-2 shadow-lg transition-shadow focus-within:shadow-xl sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                maxLength={19}
                value={trackingId}
                onChange={(e) => {
                  const formatted = formatTrackingIdInput(e.target.value);
                  setTrackingId(formatted);
                  if (trackingError) setTrackingError(null);
                }}
                placeholder="Enter Tracking ID (e.g. TRK-DEMO-1001)"
                className="h-12 w-full rounded-xl bg-transparent pl-10 pr-4 font-mono text-sm uppercase tracking-wide outline-none"
              />
            </div>
            <Button
              type="submit"
              size="lg"
              className="h-12 rounded-xl px-6 transition-transform active:scale-[0.98]"
            >
              Track Shipment
              <ArrowRight className="ml-2 size-4" />
            </Button>
          </form>
          {trackingError && (
            <p className="mt-2 text-xs font-medium text-destructive">{trackingError}</p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
            <span>Try live demo:</span>
            <button
              type="button"
              onClick={() => router.push('/track/TRK-DEMO-1001')}
              className="rounded-md border bg-card px-2.5 py-1 font-mono font-semibold text-foreground shadow-xs transition hover:bg-muted"
            >
              TRK-DEMO-1001
            </button>
          </div>
        </motion.section>

        {/* Platform Statistics Section */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {STATS.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border bg-card p-6 shadow-xs transition hover:shadow-md"
            >
              <p className="text-3xl font-bold tracking-tight">{stat.value}</p>
              <p className="mt-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {stat.label}
              </p>
            </div>
          ))}
        </motion.section>

        {/* Feature Cards */}
        <section className="space-y-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Built for modern multi-tenant logistics
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Everything courier operators, delivery agents, and customers need in one unified
              platform.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.05 }}
                  className="group rounded-2xl border bg-card p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="flex size-10 items-center justify-center rounded-xl border bg-muted/60 text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="mt-4 font-semibold">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Live Tracking Preview */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45 }}
          className="rounded-3xl border bg-card p-6 shadow-sm sm:p-10"
        >
          <div className="grid gap-10 lg:grid-cols-5 lg:items-center">
            <div className="space-y-4 lg:col-span-2">
              <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium">
                <Radio className="size-3.5 animate-pulse" />
                Live Tracking Preview
              </span>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Real-time visibility at every hub & milestone.
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Customers follow every scan from origin pickup to sorting hubs and last-mile
                courier dispatch—complete with live ETA, route hops, and map coordinates.
              </p>

              {/* Route Visualization */}
              <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Optimized Hub Route
                </p>
                <div className="flex items-center justify-between gap-2 text-xs font-mono font-semibold">
                  <span className="rounded-md border bg-background px-2.5 py-1">BOM-HUB</span>
                  <span className="h-px flex-1 bg-border" />
                  <span className="rounded-md border bg-primary px-2.5 py-1 text-primary-foreground">
                    PNQ-HUB
                  </span>
                  <span className="h-px flex-1 border-t border-dashed border-border" />
                  <span className="rounded-md border bg-background px-2.5 py-1 text-muted-foreground">
                    Doorstep
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <Link href="/track/TRK-DEMO-1001">
                  <Button className="transition-transform active:scale-[0.98]">
                    Open Live Demo Tracker
                    <ArrowRight className="ml-2 size-4" />
                  </Button>
                </Link>
              </div>
            </div>

            {/* Realistic Shipment Card + Timeline */}
            <div className="rounded-2xl border bg-background p-5 shadow-sm lg:col-span-3 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div>
                  <p className="text-xs text-muted-foreground">Tracking ID</p>
                  <p className="font-mono text-lg font-bold">TRK-DEMO-1001</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted px-3 py-1 text-xs font-semibold">
                    <Truck className="size-3.5" />
                    Out for Delivery
                  </span>
                </div>
              </div>

              <div className="relative space-y-4">
                <div
                  aria-hidden="true"
                  className="absolute left-[11px] top-2 bottom-2 w-px bg-border"
                />
                {PREVIEW_TIMELINE.map((ev) => (
                  <div key={ev.status} className="relative flex items-start gap-4">
                    <div
                      className={`relative z-10 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border ${
                        ev.active
                          ? 'bg-primary text-primary-foreground border-primary ring-4 ring-foreground/10'
                          : ev.done
                            ? 'bg-background text-foreground border-foreground/40'
                            : 'bg-muted text-muted-foreground border-border'
                      }`}
                    >
                      {ev.active ? (
                        <Truck className="size-3" />
                      ) : (
                        <CheckCircle2 className="size-3" />
                      )}
                    </div>
                    <div className="flex-1 flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{ev.status}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <MapPin className="size-3" />
                          {ev.location}
                        </p>
                      </div>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="size-3" />
                        {ev.time}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.section>

        {/* How It Works (4-Step Process) */}
        <section className="space-y-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">How Trackora works</h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              A streamlined 4-step workflow from parcel creation to verified doorstep delivery.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item, idx) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className="rounded-2xl border bg-card p-6 shadow-xs transition hover:shadow-md"
              >
                <span className="inline-flex items-center justify-center rounded-lg border bg-muted px-2.5 py-1 font-mono text-xs font-bold">
                  STEP {item.step}
                </span>
                <h3 className="mt-4 font-semibold flex items-center gap-2">
                  <Package className="size-4 text-muted-foreground" />
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* CTA Banner */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
          className="rounded-2xl border bg-primary p-8 text-primary-foreground shadow-sm flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <PackageCheck className="size-5" />
              Operate a courier company on Trackora?
            </h2>
            <p className="mt-1 text-sm opacity-80">
              Onboard your courier tenant in seconds or sign in as Super Admin, Courier Admin, or
              Delivery Agent.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/login">
              <Button
                variant="outline"
                className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
              >
                Sign in
              </Button>
            </Link>
            <Link href="/register">
              <Button variant="secondary">Register Courier</Button>
            </Link>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
