import bcrypt from 'bcryptjs';
import { prisma } from '../../config/db';
import { recordAuditLog } from '../../utils/audit';
import { AppError } from '../../utils/errors';
import type { z } from 'zod';
import type {
  createPlanSchema,
  createTenantSchema,
  updatePlanSchema,
  updateTenantSchema,
} from './admin.schema';

export async function listPlans() {
  return prisma.subscriptionPlan.findMany({
    orderBy: { priceMonthly: 'asc' },
    include: {
      _count: { select: { tenants: true } },
    },
  });
}

export async function createPlan(
  input: z.infer<typeof createPlanSchema>,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const existing = await prisma.subscriptionPlan.findFirst({
    where: { OR: [{ slug: input.slug }, { name: input.name }] },
  });
  if (existing) {
    throw new AppError(409, 'Subscription plan with this name or slug already exists', 'PLAN_EXISTS');
  }

  const plan = await prisma.subscriptionPlan.create({ data: input });

  await recordAuditLog({
    actorUserId,
    action: 'PLAN_CREATED',
    resourceType: 'SubscriptionPlan',
    resourceId: plan.id,
    metadata: { name: plan.name, slug: plan.slug },
    ipAddress,
  });

  return plan;
}

export async function updatePlan(
  planId: string,
  input: z.infer<typeof updatePlanSchema>,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const existing = await prisma.subscriptionPlan.findUnique({ where: { id: planId } });
  if (!existing) {
    throw new AppError(404, 'Subscription plan not found', 'PLAN_NOT_FOUND');
  }

  const updated = await prisma.subscriptionPlan.update({
    where: { id: planId },
    data: input,
  });

  await recordAuditLog({
    actorUserId,
    action: 'PLAN_UPDATED',
    resourceType: 'SubscriptionPlan',
    resourceId: planId,
    ipAddress,
  });

  return updated;
}

export async function listTenants() {
  return prisma.tenant.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      plan: { select: { id: true, name: true, slug: true, priceMonthly: true } },
      _count: {
        select: { users: true, hubs: true, agents: true, shipments: true },
      },
    },
  });
}

export async function createTenantWithAdmin(
  input: z.infer<typeof createTenantSchema>,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const [existingSlug, existingUser] = await Promise.all([
    prisma.tenant.findUnique({ where: { slug: input.slug } }),
    prisma.user.findUnique({ where: { email: input.adminEmail.toLowerCase() } }),
  ]);

  if (existingSlug) {
    throw new AppError(409, 'Tenant slug already exists', 'TENANT_SLUG_EXISTS');
  }
  if (existingUser) {
    throw new AppError(409, 'Admin email is already registered', 'EMAIL_EXISTS');
  }

  if (input.planId) {
    const plan = await prisma.subscriptionPlan.findUnique({ where: { id: input.planId } });
    if (!plan) {
      throw new AppError(404, 'Subscription plan not found', 'PLAN_NOT_FOUND');
    }
  }

  const passwordHash = await bcrypt.hash(input.adminPassword, 10);

  const created = await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: {
        name: input.name,
        slug: input.slug,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone ?? null,
        address: input.address ?? null,
        planId: input.planId ?? null,
      },
      include: {
        plan: { select: { id: true, name: true, slug: true } },
      },
    });

    const adminUser = await tx.user.create({
      data: {
        tenantId: tenant.id,
        name: input.adminName,
        email: input.adminEmail.toLowerCase(),
        passwordHash,
        role: 'TENANT_ADMIN',
        phone: input.contactPhone ?? null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    return { tenant, adminUser };
  });

  await recordAuditLog({
    tenantId: created.tenant.id,
    actorUserId,
    action: 'TENANT_CREATED_BY_ADMIN',
    resourceType: 'Tenant',
    resourceId: created.tenant.id,
    ipAddress,
  });

  return created;
}

export async function updateTenant(
  tenantId: string,
  input: z.infer<typeof updateTenantSchema>,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const existing = await prisma.tenant.findUnique({ where: { id: tenantId } });
  if (!existing) {
    throw new AppError(404, 'Tenant not found', 'TENANT_NOT_FOUND');
  }

  const updated = await prisma.tenant.update({
    where: { id: tenantId },
    data: input,
    include: {
      plan: { select: { id: true, name: true, slug: true } },
    },
  });

  await recordAuditLog({
    tenantId,
    actorUserId,
    action: 'TENANT_UPDATED',
    resourceType: 'Tenant',
    resourceId: tenantId,
    metadata: input,
    ipAddress,
  });

  return updated;
}

export async function assignPlanToTenant(
  tenantId: string,
  planId: string,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const [tenant, plan] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId } }),
    prisma.subscriptionPlan.findUnique({ where: { id: planId } }),
  ]);

  if (!tenant) {
    throw new AppError(404, 'Tenant not found', 'TENANT_NOT_FOUND');
  }
  if (!plan) {
    throw new AppError(404, 'Subscription plan not found', 'PLAN_NOT_FOUND');
  }

  const updated = await prisma.tenant.update({
    where: { id: tenantId },
    data: { planId },
    include: {
      plan: true,
    },
  });

  await recordAuditLog({
    tenantId,
    actorUserId,
    action: 'TENANT_PLAN_ASSIGNED',
    resourceType: 'Tenant',
    resourceId: tenantId,
    metadata: { planId, planName: plan.name },
    ipAddress,
  });

  return updated;
}

export async function getPlatformOverview() {
  const [totalTenants, activeTenants, totalPlans, totalShipments, deliveredShipments, recentAuditLogs] =
    await Promise.all([
      prisma.tenant.count(),
      prisma.tenant.count({ where: { isActive: true } }),
      prisma.subscriptionPlan.count(),
      prisma.shipment.count(),
      prisma.shipment.count({ where: { currentStatus: 'DELIVERED' } }),
      prisma.auditLog.findMany({
        take: 20,
        orderBy: { createdAt: 'desc' },
        include: {
          actorUser: { select: { id: true, name: true, email: true, role: true } },
          tenant: { select: { id: true, name: true, slug: true } },
        },
      }),
    ]);

  return {
    totalTenants,
    activeTenants,
    totalPlans,
    totalShipments,
    deliveredShipments,
    recentAuditLogs,
  };
}

export async function listAuditLogs(query: {
  page: number;
  limit: number;
  action?: string;
  search?: string;
}) {
  const where: Record<string, unknown> = {};

  if (query.action) {
    where.action = query.action;
  }

  if (query.search) {
    where.OR = [
      { action: { contains: query.search, mode: 'insensitive' } },
      { resourceType: { contains: query.search, mode: 'insensitive' } },
      { actorUser: { email: { contains: query.search, mode: 'insensitive' } } },
      { tenant: { name: { contains: query.search, mode: 'insensitive' } } },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total, actionGroups] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { createdAt: 'desc' },
      include: {
        actorUser: { select: { id: true, name: true, email: true, role: true } },
        tenant: { select: { id: true, name: true, slug: true } },
      },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.groupBy({
      by: ['action'],
      orderBy: { action: 'asc' },
    }),
  ]);

  return {
    items,
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.max(1, Math.ceil(total / query.limit)),
    availableActions: actionGroups.map((g) => g.action),
  };
}
