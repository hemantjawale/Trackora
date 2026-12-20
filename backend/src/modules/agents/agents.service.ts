import bcrypt from 'bcryptjs';
import type { z } from 'zod';
import { prisma } from '../../config/db';
import { recordAuditLog } from '../../utils/audit';
import { AppError } from '../../utils/errors';
import type {
  createAgentSchema,
  updateAgentLocationSchema,
  updateAgentSchema,
} from './agents.schema';

export async function listAgents(tenantId: string) {
  return prisma.agent.findMany({
    where: { tenantId },
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
      hub: { select: { id: true, name: true, code: true, city: true } },
      _count: { select: { shipments: true } },
    },
  });
}

export async function createAgent(
  tenantId: string,
  input: z.infer<typeof createAgentSchema>,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { plan: true, _count: { select: { agents: true } } },
  });

  if (!tenant) {
    throw new AppError(404, 'Tenant not found', 'TENANT_NOT_FOUND');
  }

  if (tenant.plan && tenant._count.agents >= tenant.plan.maxAgents) {
    throw new AppError(
      403,
      `Agent limit reached for your subscription plan (${tenant.plan.maxAgents})`,
      'PLAN_LIMIT_REACHED',
    );
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
  });
  if (existingUser) {
    throw new AppError(409, 'Email is already registered', 'EMAIL_EXISTS');
  }

  if (input.hubId) {
    const hub = await prisma.hub.findFirst({ where: { id: input.hubId, tenantId } });
    if (!hub) {
      throw new AppError(404, 'Hub not found for this tenant', 'HUB_NOT_FOUND');
    }
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const agent = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        tenantId,
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash,
        role: 'DELIVERY_AGENT',
        phone: input.phone ?? null,
      },
    });

    return tx.agent.create({
      data: {
        tenantId,
        userId: user.id,
        hubId: input.hubId ?? null,
        vehicleType: input.vehicleType,
        vehicleNumber: input.vehicleNumber ?? null,
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
        hub: { select: { id: true, name: true, code: true, city: true } },
      },
    });
  });

  await recordAuditLog({
    tenantId,
    actorUserId,
    action: 'AGENT_CREATED',
    resourceType: 'Agent',
    resourceId: agent.id,
    ipAddress,
  });

  return agent;
}

export async function updateAgent(
  tenantId: string,
  agentId: string,
  input: z.infer<typeof updateAgentSchema>,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const agent = await prisma.agent.findFirst({ where: { id: agentId, tenantId } });
  if (!agent) {
    throw new AppError(404, 'Agent not found', 'AGENT_NOT_FOUND');
  }

  if (input.hubId) {
    const hub = await prisma.hub.findFirst({ where: { id: input.hubId, tenantId } });
    if (!hub) {
      throw new AppError(404, 'Hub not found for this tenant', 'HUB_NOT_FOUND');
    }
  }

  const updated = await prisma.agent.update({
    where: { id: agentId },
    data: input,
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
      hub: { select: { id: true, name: true, code: true, city: true } },
    },
  });

  await recordAuditLog({
    tenantId,
    actorUserId,
    action: 'AGENT_UPDATED',
    resourceType: 'Agent',
    resourceId: agentId,
    ipAddress,
  });

  return updated;
}

export async function updateMyLocation(
  userId: string,
  input: z.infer<typeof updateAgentLocationSchema>,
) {
  const agent = await prisma.agent.findUnique({ where: { userId } });
  if (!agent) {
    throw new AppError(404, 'Agent profile not found for this user', 'AGENT_NOT_FOUND');
  }

  return prisma.agent.update({
    where: { id: agent.id },
    data: {
      currentLat: input.latitude,
      currentLng: input.longitude,
      lastLocationAt: new Date(),
    },
    select: {
      id: true,
      currentLat: true,
      currentLng: true,
      lastLocationAt: true,
    },
  });
}
