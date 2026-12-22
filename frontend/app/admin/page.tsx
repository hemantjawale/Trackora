'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CreditCard, Plus, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { apiFetch } from '@/lib/api';
import { validateEmailField } from '@/lib/validators';
import type { SubscriptionPlan, Tenant } from '@/lib/types';

interface AuditLogsPage {
  items: PlatformOverview['recentAuditLogs'];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  availableActions: string[];
}

interface PlatformOverview {
  totalTenants: number;
  activeTenants: number;
  totalPlans: number;
  totalShipments: number;
  deliveredShipments: number;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    resourceType: string;
    createdAt: string;
    actorUser?: { name: string; email: string } | null;
    tenant?: { name: string } | null;
  }>;
}

export default function SuperAdminPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [planName, setPlanName] = useState('');
  const [planSlug, setPlanSlug] = useState('');
  const [priceMonthly, setPriceMonthly] = useState('1999');
  const [maxShipments, setMaxShipments] = useState('5000');

  const [tenantName, setTenantName] = useState('');
  const [tenantSlug, setTenantSlug] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('Password123!');
  const [tenantFormErrors, setTenantFormErrors] = useState<Record<string, string>>({});

  const [auditPage, setAuditPage] = useState(1);
  const [auditAction, setAuditAction] = useState('');
  const [auditSearch, setAuditSearch] = useState('');

  useEffect(() => {
    if (!loading && (!user || user.role !== 'SUPER_ADMIN')) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiFetch<PlatformOverview>('/api/admin/overview'),
    enabled: user?.role === 'SUPER_ADMIN',
  });

  const plansQuery = useQuery({
    queryKey: ['admin-plans'],
    queryFn: () => apiFetch<SubscriptionPlan[]>('/api/admin/plans'),
    enabled: user?.role === 'SUPER_ADMIN',
  });

  const tenantsQuery = useQuery({
    queryKey: ['admin-tenants'],
    queryFn: () => apiFetch<Tenant[]>('/api/admin/tenants'),
    enabled: user?.role === 'SUPER_ADMIN',
  });

  const auditLogsQuery = useQuery({
    queryKey: ['admin-audit-logs', auditPage, auditAction, auditSearch],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(auditPage),
        limit: '5',
      });
      if (auditAction) params.set('action', auditAction);
      if (auditSearch.trim()) params.set('search', auditSearch.trim());
      return apiFetch<AuditLogsPage>(`/api/admin/audit-logs?${params.toString()}`);
    },
    enabled: user?.role === 'SUPER_ADMIN',
  });

  const createPlanMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/admin/plans', {
        method: 'POST',
        body: JSON.stringify({
          name: planName,
          slug: planSlug.toLowerCase(),
          priceMonthly: Number(priceMonthly),
          maxShipmentsPerMonth: Number(maxShipments),
          maxHubs: 20,
          maxAgents: 100,
          features: ['Public Tracking', 'Email Notifications', 'Route Optimization'],
        }),
      }),
    onSuccess: () => {
      toast.success('Subscription plan created');
      setPlanName('');
      setPlanSlug('');
      void queryClient.invalidateQueries({ queryKey: ['admin-plans'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createTenantMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/admin/tenants', {
        method: 'POST',
        body: JSON.stringify({
          name: tenantName,
          slug: tenantSlug.toLowerCase(),
          contactEmail,
          adminName,
          adminEmail,
          adminPassword,
        }),
      }),
    onSuccess: () => {
      toast.success('Courier tenant created');
      setTenantName('');
      setTenantSlug('');
      setContactEmail('');
      setAdminName('');
      setAdminEmail('');
      void queryClient.invalidateQueries({ queryKey: ['admin-tenants'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleTenantMutation = useMutation({
    mutationFn: (payload: { id: string; isActive: boolean }) =>
      apiFetch(`/api/admin/tenants/${payload.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: payload.isActive }),
      }),
    onSuccess: () => {
      toast.success('Tenant status updated');
      void queryClient.invalidateQueries({ queryKey: ['admin-tenants'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const assignPlanMutation = useMutation({
    mutationFn: (payload: { tenantId: string; planId: string }) =>
      apiFetch(`/api/admin/tenants/${payload.tenantId}/assign-plan`, {
        method: 'POST',
        body: JSON.stringify({ planId: payload.planId }),
      }),
    onSuccess: () => {
      toast.success('Subscription plan assigned');
      void queryClient.invalidateQueries({ queryKey: ['admin-tenants'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (loading || user?.role !== 'SUPER_ADMIN') {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-muted-foreground">Loading Super Admin portal...</div>;
  }

  const overview = overviewQuery.data;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShieldCheck className="size-6 text-primary" />
          Platform Super Admin
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage courier company tenants, subscription plans, and platform audit logs.
        </p>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Total Tenants', value: overview?.totalTenants ?? 0 },
          { label: 'Active Tenants', value: overview?.activeTenants ?? 0 },
          { label: 'Subscription Plans', value: overview?.totalPlans ?? 0 },
          { label: 'Total Shipments', value: overview?.totalShipments ?? 0 },
          { label: 'Delivered Parcels', value: overview?.deliveredShipments ?? 0 },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border bg-card p-5">
            <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
            <p className="mt-2 text-2xl font-bold">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Forms */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          noValidate
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            const errs: Record<string, string> = {};
            const cEmailErr = validateEmailField(contactEmail, true);
            if (cEmailErr) errs.contactEmail = cEmailErr;
            const aEmailErr = validateEmailField(adminEmail, true);
            if (aEmailErr) errs.adminEmail = aEmailErr;
            setTenantFormErrors(errs);
            if (Object.keys(errs).length > 0) {
              toast.error('Please enter valid email addresses');
              return;
            }
            createTenantMutation.mutate();
          }}
          className="rounded-xl border bg-card p-6 space-y-4"
        >
          <h2 className="font-semibold flex items-center gap-2">
            <Building2 className="size-4 text-primary" />
            Create Courier Tenant
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              placeholder="Company Name"
              value={tenantName}
              onChange={(e) => {
                setTenantName(e.target.value);
                setTenantSlug(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, ''),
                );
              }}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
            <input
              required
              placeholder="Slug (e.g. fast-ship)"
              value={tenantSlug}
              onChange={(e) => setTenantSlug(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 font-mono text-sm"
            />
            <div>
              <input
                required
                type="email"
                placeholder="Contact Email"
                value={contactEmail}
                onChange={(e) => {
                  const val = e.target.value;
                  setContactEmail(val);
                  setTenantFormErrors((prev) => ({
                    ...prev,
                    contactEmail: val.trim() ? validateEmailField(val, true) : '',
                  }));
                }}
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
              {tenantFormErrors.contactEmail && (
                <p className="mt-1 text-xs text-destructive">{tenantFormErrors.contactEmail}</p>
              )}
            </div>
            <input
              required
              placeholder="Admin Full Name"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
            <div>
              <input
                required
                type="email"
                placeholder="Admin Login Email"
                value={adminEmail}
                onChange={(e) => {
                  const val = e.target.value;
                  setAdminEmail(val);
                  setTenantFormErrors((prev) => ({
                    ...prev,
                    adminEmail: val.trim() ? validateEmailField(val, true) : '',
                  }));
                }}
                className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
              {tenantFormErrors.adminEmail && (
                <p className="mt-1 text-xs text-destructive">{tenantFormErrors.adminEmail}</p>
              )}
            </div>
            <input
              required
              type="password"
              placeholder="Admin Password"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
          </div>
          <Button type="submit" size="sm" disabled={createTenantMutation.isPending}>
            <Plus className="mr-1.5 size-4" />
            Create Tenant
          </Button>
        </form>

        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createPlanMutation.mutate();
          }}
          className="rounded-xl border bg-card p-6 space-y-4"
        >
          <h2 className="font-semibold flex items-center gap-2">
            <CreditCard className="size-4 text-primary" />
            Create Subscription Plan
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              placeholder="Plan Name (e.g. Growth)"
              value={planName}
              onChange={(e) => {
                setPlanName(e.target.value);
                setPlanSlug(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, ''),
                );
              }}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
            <input
              required
              placeholder="Slug (e.g. growth)"
              value={planSlug}
              onChange={(e) => setPlanSlug(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 font-mono text-sm"
            />
            <input
              required
              type="number"
              placeholder="Monthly Price (₹)"
              value={priceMonthly}
              onChange={(e) => setPriceMonthly(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
            <input
              required
              type="number"
              placeholder="Max Shipments / Month"
              value={maxShipments}
              onChange={(e) => setMaxShipments(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
          </div>
          <Button type="submit" size="sm" disabled={createPlanMutation.isPending}>
            <Plus className="mr-1.5 size-4" />
            Create Plan
          </Button>
        </form>
      </div>

      {/* Tenants Table */}
      <div className="rounded-xl border bg-card p-6">
        <h2 className="font-semibold">Courier Companies ({tenantsQuery.data?.length ?? 0})</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="pb-2">Company</th>
                <th className="pb-2">Plan</th>
                <th className="pb-2">Stats</th>
                <th className="pb-2">Status</th>
                <th className="pb-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tenantsQuery.data?.map((tenant) => (
                <tr key={tenant.id}>
                  <td className="py-3">
                    <p className="font-medium">{tenant.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{tenant.slug}</p>
                  </td>
                  <td className="py-3">
                    <Select
                      value={tenant.planId ?? ''}
                      onChange={(e) => {
                        if (e.target.value) {
                          assignPlanMutation.mutate({ tenantId: tenant.id, planId: e.target.value });
                        }
                      }}
                      className="h-8 w-auto min-w-[170px] text-xs"
                    >
                      <option value="">No Plan</option>
                      {plansQuery.data?.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (₹{p.priceMonthly.toLocaleString('en-IN')}/mo)
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="py-3 text-xs text-muted-foreground">
                    {tenant._count?.shipments ?? 0} shipments · {tenant._count?.hubs ?? 0} hubs ·{' '}
                    {tenant._count?.agents ?? 0} agents
                  </td>
                  <td className="py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        tenant.isActive
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          : 'bg-destructive/15 text-destructive'
                      }`}
                    >
                      {tenant.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        toggleTenantMutation.mutate({ id: tenant.id, isActive: !tenant.isActive })
                      }
                    >
                      {tenant.isActive ? 'Suspend' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="rounded-xl border bg-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Recent Security & Audit Logs</h2>
            <p className="text-xs text-muted-foreground">
              {auditLogsQuery.data?.total ?? 0} total events · 5 per page
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Filter by email, resource, action..."
              value={auditSearch}
              onChange={(e) => {
                setAuditSearch(e.target.value);
                setAuditPage(1);
              }}
              className="h-9 rounded-md border bg-background px-3 text-sm"
            />
            <Select
              value={auditAction}
              onChange={(e) => {
                setAuditAction(e.target.value);
                setAuditPage(1);
              }}
              className="w-auto min-w-[200px]"
            >
              <option value="">All Actions</option>
              {auditLogsQuery.data?.availableActions.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          {auditLogsQuery.isLoading && (
            <p className="py-4 text-center text-muted-foreground">Loading audit logs...</p>
          )}
          {!auditLogsQuery.isLoading && auditLogsQuery.data?.items.length === 0 && (
            <p className="py-4 text-center text-muted-foreground">
              No audit logs match the current filter.
            </p>
          )}
          {auditLogsQuery.data?.items.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2"
            >
              <div>
                <span className="font-mono font-semibold">{log.action}</span>{' '}
                <span className="text-muted-foreground">
                  on {log.resourceType}
                  {log.actorUser ? ` by ${log.actorUser.email}` : ''}
                </span>
              </div>
              <span className="text-muted-foreground">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>

        {auditLogsQuery.data && auditLogsQuery.data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t pt-3 text-xs">
            <span className="text-muted-foreground">
              Page {auditLogsQuery.data.page} of {auditLogsQuery.data.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={auditPage <= 1}
                onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={auditPage >= auditLogsQuery.data.totalPages}
                onClick={() =>
                  setAuditPage((p) => Math.min(auditLogsQuery.data!.totalPages, p + 1))
                }
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
