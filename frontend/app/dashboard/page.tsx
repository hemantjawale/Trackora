'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  ExternalLink,
  LocateFixed,
  MapPin,
  Package,
  Plus,
  Printer,
  QrCode,
  Route,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { AddressPickerModal, reverseGeocodeCoords } from '@/components/address-picker-modal';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { apiFetch } from '@/lib/api';
import { sanitizePhoneInput, validateEmailField, validatePhoneField } from '@/lib/validators';
import {
  SHIPMENT_STATUS_LABELS,
  SHIPMENT_STATUS_TRANSITIONS,
  type Agent,
  type AnalyticsOverview,
  type Hub,
  type Shipment,
  type ShipmentStatus,
} from '@/lib/types';

export default function CourierDashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'shipments' | 'hubs' | 'agents'>('shipments');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  // Shipment form
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [senderAddress, setSenderAddress] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [originHubId, setOriginHubId] = useState('');
  const [destinationHubId, setDestinationHubId] = useState('');
  const [mapPickerTarget, setMapPickerTarget] = useState<'sender' | 'recipient' | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [agentErrors, setAgentErrors] = useState<Record<string, string>>({});

  // Hub form
  const [hubName, setHubName] = useState('');
  const [hubCode, setHubCode] = useState('');
  const [hubCity, setHubCity] = useState('');
  const [hubAddress, setHubAddress] = useState('');
  const [hubLat, setHubLat] = useState('');
  const [hubLng, setHubLng] = useState('');

  // Agent form
  const [agentName, setAgentName] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [agentPassword, setAgentPassword] = useState('Password123!');
  const [agentPhone, setAgentPhone] = useState('');
  const [agentVehicle, setAgentVehicle] = useState('Cargo Van');
  const [agentHubId, setAgentHubId] = useState('');

  // QR / Route inspection
  const [qrPreview, setQrPreview] = useState<{
    trackingId: string;
    trackingUrl: string;
    qrDataUrl: string;
    recipientName: string;
    recipientAddress: string;
  } | null>(null);
  const [routePreview, setRoutePreview] = useState<{
    trackingId: string;
    totalDistanceKm: number;
    estimatedHours: number;
    hubs: Array<{ id: string; code: string; name: string; city: string }>;
  } | null>(null);

  useEffect(() => {
    if (!loading && (!user || (user.role !== 'TENANT_ADMIN' && user.role !== 'SUPER_ADMIN'))) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  const enabled = user?.role === 'TENANT_ADMIN' || user?.role === 'SUPER_ADMIN';

  const analyticsQuery = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: () => apiFetch<AnalyticsOverview>('/api/analytics/overview'),
    enabled,
  });

  const shipmentsQuery = useQuery({
    queryKey: ['shipments', statusFilter, search],
    queryFn: () => {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (search) params.set('search', search);
      const qs = params.toString();
      return apiFetch<Shipment[]>(`/api/shipments${qs ? `?${qs}` : ''}`);
    },
    enabled,
  });

  const hubsQuery = useQuery({
    queryKey: ['hubs'],
    queryFn: () => apiFetch<Hub[]>('/api/hubs'),
    enabled,
  });

  const agentsQuery = useQuery({
    queryKey: ['agents'],
    queryFn: () => apiFetch<Agent[]>('/api/agents'),
    enabled,
  });

  const createShipmentMutation = useMutation({
    mutationFn: () =>
      apiFetch<Shipment>('/api/shipments', {
        method: 'POST',
        body: JSON.stringify({
          senderName,
          senderEmail: senderEmail.trim() || null,
          senderPhone,
          senderAddress,
          recipientName,
          recipientEmail: recipientEmail.trim() || null,
          recipientPhone,
          recipientAddress,
          originHubId: originHubId || null,
          destinationHubId: destinationHubId || null,
        }),
      }),
    onSuccess: (created) => {
      toast.success(`Shipment ${created.trackingId} created`);
      setSenderName('');
      setSenderEmail('');
      setSenderPhone('');
      setSenderAddress('');
      setRecipientName('');
      setRecipientEmail('');
      setRecipientPhone('');
      setRecipientAddress('');
      setFormErrors({});
      void queryClient.invalidateQueries({ queryKey: ['shipments'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handlePhoneChange = (
    raw: string,
    setter: (val: string) => void,
    setErrs: React.Dispatch<React.SetStateAction<Record<string, string>>>,
    fieldKey: string,
  ) => {
    const { value, error } = sanitizePhoneInput(raw);
    setter(value);
    setErrs((prev) => ({
      ...prev,
      [fieldKey]: error,
    }));
  };

  const validateAndCreateShipment = (e: FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    const sPhoneErr = validatePhoneField(senderPhone, 'Sender phone');
    if (sPhoneErr) errors.senderPhone = sPhoneErr;

    const sEmailErr = validateEmailField(senderEmail, false);
    if (sEmailErr) errors.senderEmail = sEmailErr;

    const rPhoneErr = validatePhoneField(recipientPhone, 'Recipient phone');
    if (rPhoneErr) errors.recipientPhone = rPhoneErr;

    const rEmailErr = validateEmailField(recipientEmail, false);
    if (rEmailErr) errors.recipientEmail = rEmailErr;

    if (senderAddress.trim().length < 4) {
      errors.senderAddress = 'Enter, pick on map, or use live location for sender address';
    }
    if (recipientAddress.trim().length < 4) {
      errors.recipientAddress = 'Enter, pick on map, or use live location for recipient address';
    }

    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast.error('Please fix the highlighted shipment form errors');
      return;
    }
    createShipmentMutation.mutate();
  };

  const fillLiveLocation = (target: 'sender' | 'recipient') => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      toast.error('Geolocation is not supported in this browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const resolved = await reverseGeocodeCoords(pos.coords.latitude, pos.coords.longitude);
        if (target === 'sender') setSenderAddress(resolved);
        else setRecipientAddress(resolved);
        toast.success('Live location applied');
      },
      () => {
        toast.error('Unable to read live location. Check browser permissions.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const assignAgentMutation = useMutation({
    mutationFn: (payload: { shipmentId: string; agentId: string }) =>
      apiFetch(`/api/shipments/${payload.shipmentId}/assign-agent`, {
        method: 'POST',
        body: JSON.stringify({ agentId: payload.agentId }),
      }),
    onSuccess: () => {
      toast.success('Delivery agent assigned');
      void queryClient.invalidateQueries({ queryKey: ['shipments'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateStatusMutation = useMutation({
    mutationFn: (payload: { shipmentId: string; status: ShipmentStatus; location: string }) =>
      apiFetch(`/api/shipments/${payload.shipmentId}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: payload.status, location: payload.location }),
      }),
    onSuccess: () => {
      toast.success('Shipment status updated');
      void queryClient.invalidateQueries({ queryKey: ['shipments'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createHubMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/hubs', {
        method: 'POST',
        body: JSON.stringify({
          name: hubName,
          code: hubCode.toUpperCase(),
          city: hubCity,
          address: hubAddress,
          ...(hubLat && hubLng ? { latitude: Number(hubLat), longitude: Number(hubLng) } : {}),
        }),
      }),
    onSuccess: () => {
      toast.success('Hub created');
      setHubName('');
      setHubCode('');
      setHubCity('');
      setHubAddress('');
      setHubLat('');
      setHubLng('');
      void queryClient.invalidateQueries({ queryKey: ['hubs'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createAgentMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/agents', {
        method: 'POST',
        body: JSON.stringify({
          name: agentName,
          email: agentEmail,
          password: agentPassword,
          phone: agentPhone || undefined,
          vehicleType: agentVehicle,
          hubId: agentHubId || null,
        }),
      }),
    onSuccess: () => {
      toast.success('Delivery agent created');
      setAgentName('');
      setAgentEmail('');
      setAgentPhone('');
      void queryClient.invalidateQueries({ queryKey: ['agents'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const inspectQr = async (shipmentId: string) => {
    try {
      const qr = await apiFetch<{
        trackingId: string;
        trackingUrl: string;
        qrDataUrl: string;
        recipientName: string;
        recipientAddress: string;
      }>(`/api/shipments/${shipmentId}/qr`);
      setQrPreview(qr);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load QR');
    }
  };

  const printQrLabel = () => {
    if (!qrPreview) return;
    const win = window.open('', '_blank', 'width=480,height=560');
    if (!win) {
      toast.error('Please allow pop-ups to print the shipping label');
      return;
    }
    win.document.write(`
      <html>
        <head>
          <title>Shipping Label - ${qrPreview.trackingId}</title>
          <style>
            body { font-family: system-ui, sans-serif; padding: 24px; color: #111; }
            .label { border: 2px solid #111; border-radius: 10px; padding: 20px; max-width: 360px; margin: 0 auto; }
            .brand { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #555; }
            .tracking { font-family: monospace; font-size: 20px; font-weight: 700; margin: 6px 0 12px; }
            .qr { display: block; width: 180px; height: 180px; margin: 12px auto; }
            .meta { border-top: 1px dashed #ccc; padding-top: 12px; font-size: 13px; line-height: 1.5; }
          </style>
        </head>
        <body>
          <div class="label">
            <div class="brand">Trackora Parcel Label</div>
            <div class="tracking">${qrPreview.trackingId}</div>
            <img class="qr" src="${qrPreview.qrDataUrl}" alt="QR ${qrPreview.trackingId}" />
            <div class="meta">
              <div><strong>Receiver:</strong> ${qrPreview.recipientName}</div>
              <div><strong>Address:</strong> ${qrPreview.recipientAddress}</div>
            </div>
          </div>
          <script>window.onload = () => { window.print(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const inspectRoute = async (shipmentId: string, trackingId: string) => {
    try {
      const route = await apiFetch<{
        totalDistanceKm: number;
        estimatedHours: number;
        hubs: Array<{ id: string; code: string; name: string; city: string }>;
      }>(`/api/shipments/${shipmentId}/route`);
      setRoutePreview({ trackingId, ...route });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Route optimization unavailable');
    }
  };

  if (loading || !enabled) {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-muted-foreground">Loading Courier Console...</div>;
  }

  const stats = analyticsQuery.data;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="size-6 text-primary" />
            {user?.tenant?.name || 'Courier'} Operations Console
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage shipments, sorting hubs, delivery agents, and analytics.
          </p>
        </div>

        <div className="flex gap-2 rounded-lg border bg-muted/40 p-1">
          {[
            { id: 'shipments', label: 'Shipments', icon: Package },
            { id: 'hubs', label: 'Hubs', icon: Warehouse },
            { id: 'agents', label: 'Agents', icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  activeTab === tab.id ? 'bg-background shadow-sm' : 'text-muted-foreground'
                }`}
              >
                <Icon className="size-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Analytics Overview */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {[
          { label: 'Total Shipments', value: stats?.totalShipments ?? 0 },
          { label: 'Delivered', value: stats?.deliveredCount ?? 0 },
          { label: 'Pending / Active', value: stats?.pendingCount ?? 0 },
          { label: 'Failed / Returned', value: stats?.failedCount ?? 0 },
          { label: 'Active Hubs', value: stats?.activeHubs ?? 0 },
          { label: 'Available Agents', value: stats?.activeAgents ?? 0 },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border bg-card p-4">
            <p className="text-xs text-muted-foreground">{card.label}</p>
            <p className="mt-1.5 text-2xl font-bold">{card.value}</p>
          </div>
        ))}
      </div>

      {stats && stats.statusBreakdown.length > 0 && (
        <div className="rounded-xl border bg-card p-5 space-y-3">
          <h2 className="text-sm font-semibold">Shipment Status Distribution</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {stats.statusBreakdown.map((item) => {
              const pct =
                stats.totalShipments > 0
                  ? Math.round((item.count / stats.totalShipments) * 100)
                  : 0;
              return (
                <div key={item.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{SHIPMENT_STATUS_LABELS[item.status]}</span>
                    <span className="text-muted-foreground">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'shipments' && (
        <div className="space-y-6">
          {/* Create Shipment */}
          <form noValidate onSubmit={validateAndCreateShipment} className="rounded-xl border bg-card p-6 space-y-4">
            <h2 className="font-semibold">Create New Shipment</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                required
                placeholder="Sender Name"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
              <div>
                <input
                  type="email"
                  placeholder="Sender Email (optional)"
                  value={senderEmail}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSenderEmail(val);
                    setFormErrors((prev) => ({
                      ...prev,
                      senderEmail: validateEmailField(val, false),
                    }));
                  }}
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
                {formErrors.senderEmail && (
                  <p className="mt-1 text-xs text-destructive">{formErrors.senderEmail}</p>
                )}
              </div>
              <div>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="Sender Phone (10 digits)"
                  value={senderPhone}
                  onChange={(e) =>
                    handlePhoneChange(e.target.value, setSenderPhone, setFormErrors, 'senderPhone')
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
                {formErrors.senderPhone && (
                  <p className="mt-1 text-xs text-destructive">{formErrors.senderPhone}</p>
                )}
              </div>
              <div>
                <div className="flex gap-1.5">
                  <input
                    required
                    placeholder="Sender Address (or Map / Live)"
                    value={senderAddress}
                    onChange={(e) => setSenderAddress(e.target.value)}
                    className="h-9 flex-1 min-w-0 rounded-md border bg-background px-3 text-sm"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    title="Use Live Location"
                    onClick={() => fillLiveLocation('sender')}
                  >
                    <LocateFixed className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    title="Pick on Map"
                    onClick={() => setMapPickerTarget('sender')}
                  >
                    <MapPin className="size-4" />
                  </Button>
                </div>
                {formErrors.senderAddress && (
                  <p className="mt-1 text-xs text-destructive">{formErrors.senderAddress}</p>
                )}
              </div>

              <input
                required
                placeholder="Recipient Name"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
              <div>
                <input
                  type="email"
                  placeholder="Recipient Email (notifications)"
                  value={recipientEmail}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRecipientEmail(val);
                    setFormErrors((prev) => ({
                      ...prev,
                      recipientEmail: validateEmailField(val, false),
                    }));
                  }}
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
                {formErrors.recipientEmail && (
                  <p className="mt-1 text-xs text-destructive">{formErrors.recipientEmail}</p>
                )}
              </div>
              <div>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="Recipient Phone (10 digits)"
                  value={recipientPhone}
                  onChange={(e) =>
                    handlePhoneChange(
                      e.target.value,
                      setRecipientPhone,
                      setFormErrors,
                      'recipientPhone',
                    )
                  }
                  className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                />
                {formErrors.recipientPhone && (
                  <p className="mt-1 text-xs text-destructive">{formErrors.recipientPhone}</p>
                )}
              </div>
              <div>
                <div className="flex gap-1.5">
                  <input
                    required
                    placeholder="Recipient Address (or Map / Live)"
                    value={recipientAddress}
                    onChange={(e) => setRecipientAddress(e.target.value)}
                    className="h-9 flex-1 min-w-0 rounded-md border bg-background px-3 text-sm"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    title="Use Live Location"
                    onClick={() => fillLiveLocation('recipient')}
                  >
                    <LocateFixed className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    title="Pick on Map"
                    onClick={() => setMapPickerTarget('recipient')}
                  >
                    <MapPin className="size-4" />
                  </Button>
                </div>
                {formErrors.recipientAddress && (
                  <p className="mt-1 text-xs text-destructive">{formErrors.recipientAddress}</p>
                )}
              </div>

              <Select value={originHubId} onChange={(e) => setOriginHubId(e.target.value)}>
                <option value="">Origin Hub (Optional)</option>
                {hubsQuery.data?.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.code})
                  </option>
                ))}
              </Select>

              <Select value={destinationHubId} onChange={(e) => setDestinationHubId(e.target.value)}>
                <option value="">Destination Hub (Optional)</option>
                {hubsQuery.data?.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.code})
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" size="sm" disabled={createShipmentMutation.isPending}>
              <Plus className="mr-1.5 size-4" />
              Create Shipment
            </Button>
          </form>

          <AddressPickerModal
            open={mapPickerTarget !== null}
            title={
              mapPickerTarget === 'sender'
                ? 'Select Sender Address on Map'
                : 'Select Recipient Address on Map'
            }
            initialAddress={mapPickerTarget === 'sender' ? senderAddress : recipientAddress}
            onClose={() => setMapPickerTarget(null)}
            onSelect={(address) => {
              if (mapPickerTarget === 'sender') setSenderAddress(address);
              else if (mapPickerTarget === 'recipient') setRecipientAddress(address);
            }}
          />

          {/* QR or Route Preview Banner */}
          {(qrPreview || routePreview) && (
            <div className="grid gap-4 md:grid-cols-2">
              {qrPreview && (
                <div className="rounded-xl border bg-card p-5 flex items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Shipping QR Label
                    </p>
                    <p className="font-mono text-base font-bold">{qrPreview.trackingId}</p>
                    <p className="text-sm font-medium">{qrPreview.recipientName}</p>
                    <p className="text-xs text-muted-foreground">{qrPreview.recipientAddress}</p>
                    <div className="flex items-center gap-2 pt-2">
                      <Button type="button" size="sm" variant="outline" onClick={printQrLabel}>
                        <Printer className="mr-1.5 size-3.5" />
                        Print Label
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setQrPreview(null)}
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrPreview.qrDataUrl}
                    alt={`QR for ${qrPreview.trackingId}`}
                    className="size-32 shrink-0 rounded border bg-white p-1"
                  />
                </div>
              )}

              {routePreview && (
                <div className="rounded-xl border bg-card p-5">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold flex items-center gap-2 text-sm">
                      <Route className="size-4 text-primary" />
                      Optimized Route ({routePreview.trackingId})
                    </p>
                    <Button variant="ghost" size="sm" onClick={() => setRoutePreview(null)}>
                      Dismiss
                    </Button>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Distance: {routePreview.totalDistanceKm} km · Est. {routePreview.estimatedHours} hrs
                  </p>
                  <p className="mt-2 text-sm font-medium">
                    {routePreview.hubs.map((h) => `${h.city} (${h.code})`).join(' → ')}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Shipments List */}
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold">Shipments ({shipmentsQuery.data?.length ?? 0})</h2>
              <div className="flex flex-wrap gap-2">
                <input
                  placeholder="Search tracking ID or recipient..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                />
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-auto min-w-[160px]"
                >
                  <option value="">All Statuses</option>
                  {Object.entries(SHIPMENT_STATUS_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="pb-2">Tracking ID</th>
                    <th className="pb-2">Recipient</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2">Assigned Agent</th>
                    <th className="pb-2 text-right">Tools</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {shipmentsQuery.data?.map((s) => (
                    <tr key={s.id}>
                      <td className="py-3 font-mono font-medium">
                        <Link
                          href={`/track/${s.trackingId}`}
                          className="inline-flex items-center gap-1 hover:underline"
                        >
                          {s.trackingId}
                          <ExternalLink className="size-3" />
                        </Link>
                      </td>
                      <td className="py-3">
                        <p className="font-medium">{s.recipientName}</p>
                        <p className="text-xs text-muted-foreground">{s.recipientAddress}</p>
                      </td>
                      <td className="py-3">
                        <Select
                          value={s.currentStatus}
                          disabled={SHIPMENT_STATUS_TRANSITIONS[s.currentStatus].length === 0}
                          onChange={(e) => {
                            const next = e.target.value as ShipmentStatus;
                            if (next === s.currentStatus) return;
                            updateStatusMutation.mutate({
                              shipmentId: s.id,
                              status: next,
                              location: s.currentHub?.city || s.recipientAddress,
                            });
                          }}
                          className="h-8 w-auto min-w-[165px] text-xs"
                        >
                          <option value={s.currentStatus}>
                            {SHIPMENT_STATUS_LABELS[s.currentStatus]}
                          </option>
                          {SHIPMENT_STATUS_TRANSITIONS[s.currentStatus].map((nextStatus) => (
                            <option key={nextStatus} value={nextStatus}>
                              {SHIPMENT_STATUS_LABELS[nextStatus]}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className="py-3">
                        <Select
                          value={s.assignedAgent?.id ?? ''}
                          onChange={(e) => {
                            if (e.target.value) {
                              assignAgentMutation.mutate({
                                shipmentId: s.id,
                                agentId: e.target.value,
                              });
                            }
                          }}
                          className="h-8 w-auto min-w-[170px] text-xs"
                        >
                          <option value="">Unassigned</option>
                          {agentsQuery.data?.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.user.name} ({a.vehicleType})
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className="py-3 text-right space-x-1.5">
                        <Button variant="outline" size="sm" onClick={() => inspectQr(s.id)}>
                          <QrCode className="size-3.5" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => inspectRoute(s.id, s.trackingId)}
                        >
                          <Route className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'hubs' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              createHubMutation.mutate();
            }}
            className="rounded-xl border bg-card p-6 space-y-3 h-fit"
          >
            <h2 className="font-semibold">Add Sorting Hub</h2>
            <input
              required
              placeholder="Hub Name (e.g. Delhi North Hub)"
              value={hubName}
              onChange={(e) => setHubName(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
            <input
              required
              placeholder="Hub Code (e.g. DEL-HUB)"
              value={hubCode}
              onChange={(e) => setHubCode(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 font-mono text-sm"
            />
            <input
              required
              placeholder="City"
              value={hubCity}
              onChange={(e) => setHubCity(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
            <input
              required
              placeholder="Full Address"
              value={hubAddress}
              onChange={(e) => setHubAddress(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                inputMode="decimal"
                placeholder="Latitude (optional)"
                value={hubLat}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '' || /^-?\d*\.?\d*$/.test(val)) {
                    setHubLat(val);
                  }
                }}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
              <input
                type="text"
                inputMode="decimal"
                placeholder="Longitude (optional)"
                value={hubLng}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '' || /^-?\d*\.?\d*$/.test(val)) {
                    setHubLng(val);
                  }
                }}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
            </div>
            <Button type="submit" size="sm" className="w-full" disabled={createHubMutation.isPending}>
              Create Hub
            </Button>
          </form>

          <div className="lg:col-span-2 grid gap-4 sm:grid-cols-2">
            {hubsQuery.data?.map((hub) => (
              <div key={hub.id} className="rounded-xl border bg-card p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold rounded bg-muted px-2 py-0.5">
                    {hub.code}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {hub._count?.currentShipments ?? 0} shipments · {hub._count?.agents ?? 0} agents
                  </span>
                </div>
                <h3 className="mt-2 font-semibold">{hub.name}</h3>
                <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                  <MapPin className="size-3.5" />
                  {hub.city} — {hub.address}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'agents' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            noValidate
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              const errs: Record<string, string> = {};
              if (agentName.trim().length < 2) {
                errs.agentName = 'Agent name must be at least 2 characters';
              }
              const emailErr = validateEmailField(agentEmail, true);
              if (emailErr) errs.agentEmail = emailErr;
              if (agentPassword.length < 8) {
                errs.agentPassword = 'Password must be at least 8 characters';
              }
              const phoneErr = validatePhoneField(agentPhone, 'Agent phone');
              if (phoneErr) errs.agentPhone = phoneErr;
              if (agentVehicle.trim().length < 2) {
                errs.agentVehicle = 'Vehicle type is required';
              }
              setAgentErrors(errs);
              if (Object.keys(errs).length > 0) {
                toast.error('Please fix the agent form validation errors');
                return;
              }
              createAgentMutation.mutate();
            }}
            className="rounded-xl border bg-card p-6 space-y-4 h-fit shadow-xs"
          >
            <div>
              <h2 className="font-semibold">Add Delivery Agent</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Create an agent account and assign a home sorting hub.
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Full Name</label>
              <input
                required
                placeholder="e.g. Rohan Kulkarni"
                value={agentName}
                onChange={(e) => {
                  setAgentName(e.target.value);
                  if (agentErrors.agentName) {
                    setAgentErrors((prev) => ({ ...prev, agentName: '' }));
                  }
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
              />
              {agentErrors.agentName && (
                <p className="text-xs text-destructive">{agentErrors.agentName}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Email Address</label>
              <input
                required
                type="email"
                placeholder="agent@swiftline.io"
                value={agentEmail}
                onChange={(e) => {
                  const val = e.target.value;
                  setAgentEmail(val);
                  setAgentErrors((prev) => ({
                    ...prev,
                    agentEmail: val.trim() ? validateEmailField(val, true) : '',
                  }));
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
              />
              {agentErrors.agentEmail && (
                <p className="text-xs text-destructive">{agentErrors.agentEmail}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Password</label>
              <input
                required
                type="password"
                placeholder="Min 8 characters"
                value={agentPassword}
                onChange={(e) => {
                  setAgentPassword(e.target.value);
                  if (agentErrors.agentPassword) {
                    setAgentErrors((prev) => ({ ...prev, agentPassword: '' }));
                  }
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
              />
              {agentErrors.agentPassword && (
                <p className="text-xs text-destructive">{agentErrors.agentPassword}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                Phone Number (10 digits)
              </label>
              <input
                required
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="9890044556"
                value={agentPhone}
                onChange={(e) =>
                  handlePhoneChange(e.target.value, setAgentPhone, setAgentErrors, 'agentPhone')
                }
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
              />
              {agentErrors.agentPhone && (
                <p className="text-xs text-destructive">{agentErrors.agentPhone}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Vehicle Type</label>
              <input
                required
                placeholder="e.g. Cargo Van"
                value={agentVehicle}
                onChange={(e) => {
                  setAgentVehicle(e.target.value);
                  if (agentErrors.agentVehicle) {
                    setAgentErrors((prev) => ({ ...prev, agentVehicle: '' }));
                  }
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
              />
              {agentErrors.agentVehicle && (
                <p className="text-xs text-destructive">{agentErrors.agentVehicle}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                Home Hub (Optional)
              </label>
              <Select value={agentHubId} onChange={(e) => setAgentHubId(e.target.value)}>
                <option value="">Unassigned</option>
                {hubsQuery.data?.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.code})
                  </option>
                ))}
              </Select>
            </div>

            <Button type="submit" size="sm" className="w-full" disabled={createAgentMutation.isPending}>
              <Plus className="mr-1.5 size-4" />
              {createAgentMutation.isPending ? 'Creating Agent...' : 'Create Agent'}
            </Button>
          </form>

          <div className="lg:col-span-2 grid gap-4 sm:grid-cols-2 h-fit">
            {agentsQuery.data?.map((agent) => {
              const initials = agent.user.name
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();
              return (
                <div
                  key={agent.id}
                  className="rounded-xl border bg-card p-5 shadow-xs space-y-4 transition hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-muted font-semibold text-xs">
                        {initials || 'AG'}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-base truncate">{agent.user.name}</h3>
                        <p className="text-xs text-muted-foreground truncate">{agent.user.email}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        agent.isAvailable
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {agent.isAvailable ? 'Available' : 'Busy'}
                    </span>
                  </div>

                  {/* Two distinct Vehicle and Hub boxes */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-lg border bg-muted/40 p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Truck className="size-3.5" />
                        Vehicle
                      </p>
                      <p className="mt-1 text-sm font-medium truncate">{agent.vehicleType}</p>
                    </div>
                    <div className="rounded-lg border bg-muted/40 p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Warehouse className="size-3.5" />
                        Home Hub
                      </p>
                      <p className="mt-1 text-sm font-medium truncate">
                        {agent.hub?.name ?? 'Unassigned'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t pt-3 text-xs">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Package className="size-3.5" />
                      Assigned Shipments
                    </span>
                    <span className="rounded-md border bg-muted/60 px-2 py-0.5 font-mono font-semibold">
                      {agent._count?.shipments ?? 0}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
