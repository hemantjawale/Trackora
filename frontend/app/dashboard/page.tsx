'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  ExternalLink,
  MapPin,
  Package,
  Plus,
  QrCode,
  Route,
  Users,
  Warehouse,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import {
  SHIPMENT_STATUS_LABELS,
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
  const [senderPhone, setSenderPhone] = useState('');
  const [senderAddress, setSenderAddress] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [originHubId, setOriginHubId] = useState('');
  const [destinationHubId, setDestinationHubId] = useState('');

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
  const [qrPreview, setQrPreview] = useState<{ trackingId: string; qrDataUrl: string } | null>(null);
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
          senderPhone,
          senderAddress,
          recipientName,
          recipientEmail: recipientEmail || null,
          recipientPhone,
          recipientAddress,
          originHubId: originHubId || null,
          destinationHubId: destinationHubId || null,
        }),
      }),
    onSuccess: (created) => {
      toast.success(`Shipment ${created.trackingId} created`);
      setSenderName('');
      setSenderPhone('');
      setSenderAddress('');
      setRecipientName('');
      setRecipientEmail('');
      setRecipientPhone('');
      setRecipientAddress('');
      void queryClient.invalidateQueries({ queryKey: ['shipments'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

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
      const qr = await apiFetch<{ trackingId: string; qrDataUrl: string }>(
        `/api/shipments/${shipmentId}/qr`,
      );
      setQrPreview(qr);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load QR');
    }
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
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              createShipmentMutation.mutate();
            }}
            className="rounded-xl border bg-card p-6 space-y-4"
          >
            <h2 className="font-semibold">Create New Shipment</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                required
                placeholder="Sender Name"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
              <input
                required
                placeholder="Sender Phone"
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
              <input
                required
                placeholder="Sender Address"
                value={senderAddress}
                onChange={(e) => setSenderAddress(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm lg:col-span-2"
              />

              <input
                required
                placeholder="Recipient Name"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
              <input
                type="email"
                placeholder="Recipient Email (notifications)"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
              <input
                required
                placeholder="Recipient Phone"
                value={recipientPhone}
                onChange={(e) => setRecipientPhone(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
              <input
                required
                placeholder="Recipient Address"
                value={recipientAddress}
                onChange={(e) => setRecipientAddress(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />

              <select
                value={originHubId}
                onChange={(e) => setOriginHubId(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Origin Hub (Optional)</option>
                {hubsQuery.data?.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.code})
                  </option>
                ))}
              </select>

              <select
                value={destinationHubId}
                onChange={(e) => setDestinationHubId(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Destination Hub (Optional)</option>
                {hubsQuery.data?.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.code})
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" size="sm" disabled={createShipmentMutation.isPending}>
              <Plus className="mr-1.5 size-4" />
              Create Shipment
            </Button>
          </form>

          {/* QR or Route Preview Banner */}
          {(qrPreview || routePreview) && (
            <div className="grid gap-4 md:grid-cols-2">
              {qrPreview && (
                <div className="rounded-xl border bg-card p-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono font-semibold">{qrPreview.trackingId}</p>
                    <p className="text-xs text-muted-foreground">Scan to look up shipment</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 px-0"
                      onClick={() => setQrPreview(null)}
                    >
                      Dismiss
                    </Button>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrPreview.qrDataUrl}
                    alt={`QR for ${qrPreview.trackingId}`}
                    className="size-28 rounded border bg-white p-1"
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
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">All Statuses</option>
                  {Object.entries(SHIPMENT_STATUS_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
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
                        <select
                          value={s.currentStatus}
                          onChange={(e) =>
                            updateStatusMutation.mutate({
                              shipmentId: s.id,
                              status: e.target.value as ShipmentStatus,
                              location: s.currentHub?.city || s.recipientAddress,
                            })
                          }
                          className="h-8 rounded border bg-background px-2 text-xs"
                        >
                          {Object.entries(SHIPMENT_STATUS_LABELS).map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3">
                        <select
                          value={s.assignedAgent?.id ?? ''}
                          onChange={(e) => {
                            if (e.target.value) {
                              assignAgentMutation.mutate({
                                shipmentId: s.id,
                                agentId: e.target.value,
                              });
                            }
                          }}
                          className="h-8 rounded border bg-background px-2 text-xs"
                        >
                          <option value="">Unassigned</option>
                          {agentsQuery.data?.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.user.name} ({a.vehicleType})
                            </option>
                          ))}
                        </select>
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
                type="number"
                step="any"
                placeholder="Latitude (optional)"
                value={hubLat}
                onChange={(e) => setHubLat(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              />
              <input
                type="number"
                step="any"
                placeholder="Longitude (optional)"
                value={hubLng}
                onChange={(e) => setHubLng(e.target.value)}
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
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              createAgentMutation.mutate();
            }}
            className="rounded-xl border bg-card p-6 space-y-3 h-fit"
          >
            <h2 className="font-semibold">Add Delivery Agent</h2>
            <input
              required
              placeholder="Agent Name"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Agent Email"
              value={agentEmail}
              onChange={(e) => setAgentEmail(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
            <input
              required
              type="password"
              placeholder="Password"
              value={agentPassword}
              onChange={(e) => setAgentPassword(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
            <input
              placeholder="Phone"
              value={agentPhone}
              onChange={(e) => setAgentPhone(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
            <input
              required
              placeholder="Vehicle Type (e.g. Cargo Van)"
              value={agentVehicle}
              onChange={(e) => setAgentVehicle(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
            <select
              value={agentHubId}
              onChange={(e) => setAgentHubId(e.target.value)}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">Assign Home Hub (Optional)</option>
              {hubsQuery.data?.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.code})
                </option>
              ))}
            </select>
            <Button type="submit" size="sm" className="w-full" disabled={createAgentMutation.isPending}>
              Create Agent
            </Button>
          </form>

          <div className="lg:col-span-2 grid gap-4 sm:grid-cols-2">
            {agentsQuery.data?.map((agent) => (
              <div key={agent.id} className="rounded-xl border bg-card p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{agent.user.name}</h3>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-700 dark:text-emerald-400">
                    {agent.isAvailable ? 'Available' : 'Busy'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{agent.user.email}</p>
                <p className="text-xs text-muted-foreground mt-2">
                  Vehicle: {agent.vehicleType} · Hub: {agent.hub?.name ?? 'Unassigned'}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Assigned Shipments: {agent._count?.shipments ?? 0}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
