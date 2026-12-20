import type { z } from 'zod';
import { prisma } from '../../config/db';
import { recordAuditLog } from '../../utils/audit';
import { AppError } from '../../utils/errors';
import type { createHubSchema, updateHubSchema } from './hubs.schema';

export async function listHubs(tenantId: string) {
  return prisma.hub.findMany({
    where: { tenantId },
    orderBy: { createdAt: 'desc' },
    include: {
      _count: {
        select: { agents: true, currentShipments: true },
      },
    },
  });
}

export async function createHub(
  tenantId: string,
  input: z.infer<typeof createHubSchema>,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { plan: true, _count: { select: { hubs: true } } },
  });

  if (!tenant) {
    throw new AppError(404, 'Tenant not found', 'TENANT_NOT_FOUND');
  }

  if (tenant.plan && tenant._count.hubs >= tenant.plan.maxHubs) {
    throw new AppError(
      403,
      `Hub limit reached for your subscription plan (${tenant.plan.maxHubs})`,
      'PLAN_LIMIT_REACHED',
    );
  }

  const existing = await prisma.hub.findUnique({
    where: { tenantId_code: { tenantId, code: input.code } },
  });
  if (existing) {
    throw new AppError(409, 'Hub code already exists for this tenant', 'HUB_CODE_EXISTS');
  }

  const hub = await prisma.hub.create({
    data: {
      tenantId,
      ...input,
    },
  });

  await recordAuditLog({
    tenantId,
    actorUserId,
    action: 'HUB_CREATED',
    resourceType: 'Hub',
    resourceId: hub.id,
    metadata: { code: hub.code, city: hub.city },
    ipAddress,
  });

  return hub;
}

export async function updateHub(
  tenantId: string,
  hubId: string,
  input: z.infer<typeof updateHubSchema>,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const hub = await prisma.hub.findFirst({ where: { id: hubId, tenantId } });
  if (!hub) {
    throw new AppError(404, 'Hub not found', 'HUB_NOT_FOUND');
  }

  const updated = await prisma.hub.update({
    where: { id: hubId },
    data: input,
  });

  await recordAuditLog({
    tenantId,
    actorUserId,
    action: 'HUB_UPDATED',
    resourceType: 'Hub',
    resourceId: hubId,
    ipAddress,
  });

  return updated;
}

export async function deleteHub(
  tenantId: string,
  hubId: string,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const hub = await prisma.hub.findFirst({ where: { id: hubId, tenantId } });
  if (!hub) {
    throw new AppError(404, 'Hub not found', 'HUB_NOT_FOUND');
  }

  await prisma.hub.delete({ where: { id: hubId } });

  await recordAuditLog({
    tenantId,
    actorUserId,
    action: 'HUB_DELETED',
    resourceType: 'Hub',
    resourceId: hubId,
    ipAddress,
  });

  return { deleted: true, id: hubId };
}
