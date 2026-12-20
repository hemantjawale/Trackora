'use client';

import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Package, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { SHIPMENT_STATUS_LABELS, type Shipment } from '@/lib/types';

export default function MyShipmentsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  const shipmentsQuery = useQuery({
    queryKey: ['my-shipments', search],
    queryFn: () =>
      apiFetch<Shipment[]>(
        `/api/shipments${search ? `?search=${encodeURIComponent(search)}` : ''}`,
      ),
    enabled: Boolean(user),
  });

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-muted-foreground">
        Loading your shipments...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Package className="size-6 text-primary" />
            My Shipments
          </h1>
          <p className="text-sm text-muted-foreground">
            Track packages associated with your account ({user.email}).
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Filter by tracking ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring/50"
          />
        </div>
      </div>

      {shipmentsQuery.isLoading ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Fetching shipments...
        </div>
      ) : shipmentsQuery.data?.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center space-y-3">
          <p className="text-sm text-muted-foreground">
            No shipments are linked to your account yet. You can still track any parcel by ID.
          </p>
          <Link href="/">
            <Button variant="outline" size="sm">
              Track by Tracking ID
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {shipmentsQuery.data?.map((shipment) => (
            <div key={shipment.id} className="rounded-xl border bg-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold">{shipment.trackingId}</span>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                  {SHIPMENT_STATUS_LABELS[shipment.currentStatus]}
                </span>
              </div>
              <div className="text-sm">
                <p className="font-medium">To: {shipment.recipientName}</p>
                <p className="text-xs text-muted-foreground">{shipment.recipientAddress}</p>
              </div>
              <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                <span>
                  {shipment.estimatedDeliveryAt
                    ? `ETA: ${new Date(shipment.estimatedDeliveryAt).toLocaleDateString()}`
                    : 'ETA pending'}
                </span>
                <Link href={`/track/${shipment.trackingId}`}>
                  <Button variant="outline" size="sm">
                    Live Track
                    <ExternalLink className="ml-1.5 size-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
