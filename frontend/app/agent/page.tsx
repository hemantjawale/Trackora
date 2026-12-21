'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LocateFixed, PackageCheck, QrCode, Truck, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers';
import { QrScannerModal } from '@/components/qr-scanner-modal';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { SHIPMENT_STATUS_LABELS, type Shipment, type ShipmentStatus } from '@/lib/types';

export default function DeliveryAgentPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [scanQuery, setScanQuery] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [locationInputs, setLocationInputs] = useState<Record<string, string>>({});
  const [remarksInputs, setRemarksInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!loading && (!user || user.role !== 'DELIVERY_AGENT')) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  const shipmentsQuery = useQuery({
    queryKey: ['agent-shipments', scanQuery],
    queryFn: () =>
      apiFetch<Shipment[]>(
        `/api/shipments${scanQuery ? `?search=${encodeURIComponent(scanQuery)}` : ''}`,
      ),
    enabled: user?.role === 'DELIVERY_AGENT',
  });

  const pingLocationMutation = useMutation({
    mutationFn: (coords: { latitude: number; longitude: number }) =>
      apiFetch('/api/agents/me/location', {
        method: 'PATCH',
        body: JSON.stringify(coords),
      }),
    onSuccess: () => toast.success('Live GPS coordinates updated'),
    onError: (err: Error) => toast.error(err.message),
  });

  const updateStatusMutation = useMutation({
    mutationFn: (payload: {
      shipmentId: string;
      status: ShipmentStatus;
      location: string;
      remarks?: string;
    }) =>
      apiFetch(`/api/shipments/${payload.shipmentId}/status`, {
        method: 'POST',
        body: JSON.stringify({
          status: payload.status,
          location: payload.location,
          remarks: payload.remarks,
        }),
      }),
    onSuccess: () => {
      toast.success('Delivery status updated');
      void queryClient.invalidateQueries({ queryKey: ['agent-shipments'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const uploadPodMutation = useMutation({
    mutationFn: async (payload: { shipmentId: string; file: File }) => {
      const formData = new FormData();
      formData.append('file', payload.file);
      return apiFetch(`/api/shipments/${payload.shipmentId}/pod`, {
        method: 'POST',
        body: formData,
      });
    },
    onSuccess: () => {
      toast.success('Proof of Delivery uploaded');
      void queryClient.invalidateQueries({ queryKey: ['agent-shipments'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleSendGps = () => {
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          pingLocationMutation.mutate({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        () => {
          // Fallback simulated Pune/Mumbai corridor coordinates if browser blocks GPS
          pingLocationMutation.mutate({ latitude: 18.5204, longitude: 73.8567 });
        },
      );
    } else {
      pingLocationMutation.mutate({ latitude: 18.5204, longitude: 73.8567 });
    }
  };

  if (loading || user?.role !== 'DELIVERY_AGENT') {
    return <div className="mx-auto max-w-3xl px-4 py-12 text-muted-foreground">Loading Agent Portal...</div>;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Truck className="size-5 text-primary" />
            Delivery Agent Portal
          </h1>
          <p className="text-xs text-muted-foreground">
            Mobile-ready dispatch & proof of delivery console
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={handleSendGps}
          disabled={pingLocationMutation.isPending}
        >
          <LocateFixed className="mr-1.5 size-4" />
          Ping Live GPS
        </Button>
      </div>

      {/* QR / Tracking Lookup */}
      <div className="flex items-center gap-2 rounded-xl border bg-card px-3 py-2">
        <QrCode className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Scan QR or enter Tracking ID to filter..."
          value={scanQuery}
          onChange={(e) => setScanQuery(e.target.value)}
          className="h-8 flex-1 bg-transparent text-sm outline-none"
        />
        <Button type="button" size="sm" variant="outline" onClick={() => setScannerOpen(true)}>
          Scan Camera
        </Button>
      </div>

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          setScanQuery(code);
          toast.success(`Scanned ${code}`);
        }}
      />

      {/* Assigned Shipments */}
      <div className="space-y-4">
        {shipmentsQuery.data?.length === 0 && (
          <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
            No assigned shipments found.
          </div>
        )}

        {shipmentsQuery.data?.map((s) => (
          <div key={s.id} className="rounded-xl border bg-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono font-bold text-base">{s.trackingId}</p>
                <p className="text-sm font-medium mt-0.5">{s.recipientName}</p>
                <p className="text-xs text-muted-foreground">{s.recipientAddress}</p>
              </div>
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                {SHIPMENT_STATUS_LABELS[s.currentStatus]}
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <input
                placeholder="Current location (e.g. Koregaon Park)"
                value={locationInputs[s.id] ?? ''}
                onChange={(e) =>
                  setLocationInputs((prev) => ({ ...prev, [s.id]: e.target.value }))
                }
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
              <input
                placeholder="Remarks (optional)"
                value={remarksInputs[s.id] ?? ''}
                onChange={(e) =>
                  setRemarksInputs((prev) => ({ ...prev, [s.id]: e.target.value }))
                }
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    'PICKED_UP',
                    'IN_TRANSIT',
                    'OUT_FOR_DELIVERY',
                    'DELIVERED',
                    'FAILED_RETRY_RETURNED',
                  ] as ShipmentStatus[]
                ).map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant={s.currentStatus === status ? 'default' : 'outline'}
                    onClick={() =>
                      updateStatusMutation.mutate({
                        shipmentId: s.id,
                        status,
                        location: locationInputs[s.id]?.trim() || s.recipientAddress,
                        remarks: remarksInputs[s.id]?.trim() || undefined,
                      })
                    }
                  >
                    {SHIPMENT_STATUS_LABELS[status]}
                  </Button>
                ))}
              </div>

              {s.currentStatus === 'DELIVERED' ? (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted">
                  {s.proofOfDeliveryUrl ? (
                    <>
                      <PackageCheck className="size-3.5 text-emerald-600" />
                      POD Uploaded
                    </>
                  ) : (
                    <>
                      <Upload className="size-3.5" />
                      Upload POD
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        uploadPodMutation.mutate({ shipmentId: s.id, file });
                      }
                    }}
                  />
                </label>
              ) : (
                <span
                  title="Mark shipment as Delivered before uploading Proof of Delivery"
                  className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-md border border-dashed px-3 py-1.5 text-xs text-muted-foreground opacity-70"
                >
                  <Upload className="size-3.5" />
                  POD requires Delivered
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
