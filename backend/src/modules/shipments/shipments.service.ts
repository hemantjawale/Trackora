import crypto from 'node:crypto';
import QRCode from 'qrcode';
import type { z } from 'zod';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import type { ShipmentStatus } from '../../generated/prisma/enums';
import type { AuthContext } from '../../middleware/auth';
import { recordAuditLog } from '../../utils/audit';
import { appCache } from '../../utils/cache';
import { AppError } from '../../utils/errors';
import { optimizeHubRoute } from '../../utils/routing';
import { getValidNextStatuses, isValidStatusTransition } from '../../utils/shipmentTransitions';
import { sendShipmentStatusNotifications } from '../notifications/notifications.service';
import type { createShipmentSchema, updateShipmentStatusSchema } from './shipments.schema';

function buildPublicTrackingUrl(trackingId: string): string {
  const baseUrl = env.CORS_ORIGIN.split(',')[0].trim().replace(/\/$/, '');
  return `${baseUrl}/track/${encodeURIComponent(trackingId)}`;
}

function generateTrackingId(): string {
  const token = crypto.randomBytes(4).toString('hex').toUpperCase();
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `TRK-${datePart}-${token}`;
}

export async function listShipments(
  tenantId: string,
  auth: AuthContext,
  filters: { status?: ShipmentStatus; search?: string },
) {
  const where: Record<string, unknown> = { tenantId };

  if (auth.role === 'DELIVERY_AGENT') {
    const agent = await prisma.agent.findUnique({ where: { userId: auth.userId } });
    if (!agent) return [];
    where.assignedAgentId = agent.id;
  } else if (auth.role === 'CUSTOMER') {
    where.customerId = auth.userId;
  }

  if (filters.status) {
    where.currentStatus = filters.status;
  }

  if (filters.search) {
    where.OR = [
      { trackingId: { contains: filters.search, mode: 'insensitive' } },
      { recipientName: { contains: filters.search, mode: 'insensitive' } },
      { senderName: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  return prisma.shipment.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      originHub: { select: { id: true, name: true, code: true, city: true } },
      currentHub: { select: { id: true, name: true, code: true, city: true } },
      destinationHub: { select: { id: true, name: true, code: true, city: true } },
      assignedAgent: {
        select: {
          id: true,
          vehicleType: true,
          user: { select: { id: true, name: true, phone: true } },
        },
      },
    },
  });
}

export async function getShipmentById(tenantId: string, shipmentId: string, auth: AuthContext) {
  const shipment = await prisma.shipment.findFirst({
    where: { id: shipmentId, tenantId },
    include: {
      originHub: true,
      currentHub: true,
      destinationHub: true,
      assignedAgent: {
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
        },
      },
      events: {
        orderBy: { createdAt: 'desc' },
        include: {
          hub: { select: { id: true, name: true, code: true, city: true } },
          updatedByUser: { select: { id: true, name: true, role: true } },
        },
      },
      notificationLogs: {
        orderBy: { createdAt: 'desc' },
        take: 15,
      },
    },
  });

  if (!shipment) {
    throw new AppError(404, 'Shipment not found', 'SHIPMENT_NOT_FOUND');
  }

  if (auth.role === 'DELIVERY_AGENT') {
    const agent = await prisma.agent.findUnique({ where: { userId: auth.userId } });
    if (!agent || shipment.assignedAgentId !== agent.id) {
      throw new AppError(403, 'You are not assigned to this shipment', 'FORBIDDEN');
    }
  } else if (auth.role === 'CUSTOMER' && shipment.customerId !== auth.userId) {
    throw new AppError(403, 'You do not have access to this shipment', 'FORBIDDEN');
  }

  return shipment;
}

export async function createShipment(
  tenantId: string,
  input: z.infer<typeof createShipmentSchema>,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { plan: true },
  });
  if (!tenant) {
    throw new AppError(404, 'Tenant not found', 'TENANT_NOT_FOUND');
  }

  if (tenant.plan) {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const monthlyCount = await prisma.shipment.count({
      where: { tenantId, createdAt: { gte: monthStart } },
    });
    if (monthlyCount >= tenant.plan.maxShipmentsPerMonth) {
      throw new AppError(
        403,
        `Monthly shipment quota (${tenant.plan.maxShipmentsPerMonth}) reached for your plan`,
        'PLAN_LIMIT_REACHED',
      );
    }
  }

  let routePathHubIds: string[] = [];
  let predictedHours = 36;

  if (input.originHubId && input.destinationHubId) {
    const tenantHubs = await prisma.hub.findMany({
      where: { tenantId, isActive: true },
      select: { id: true, name: true, code: true, city: true, latitude: true, longitude: true },
    });
    const route = optimizeHubRoute(tenantHubs, input.originHubId, input.destinationHubId);
    routePathHubIds = route.hubIds;
    predictedHours = route.estimatedHours;
  }

  const estimatedDeliveryAt = input.estimatedDeliveryAt
    ? new Date(input.estimatedDeliveryAt)
    : new Date(Date.now() + predictedHours * 3600 * 1000);

  const trackingId = generateTrackingId();
  const qrCodePayload = buildPublicTrackingUrl(trackingId);

  const shipment = await prisma.$transaction(async (tx) => {
    const created = await tx.shipment.create({
      data: {
        tenantId,
        trackingId,
        customerId: input.customerId ?? null,
        senderName: input.senderName,
        senderEmail: input.senderEmail ?? null,
        senderPhone: input.senderPhone,
        senderAddress: input.senderAddress,
        recipientName: input.recipientName,
        recipientEmail: input.recipientEmail ?? null,
        recipientPhone: input.recipientPhone,
        recipientAddress: input.recipientAddress,
        originHubId: input.originHubId ?? null,
        currentHubId: input.originHubId ?? null,
        destinationHubId: input.destinationHubId ?? null,
        assignedAgentId: input.assignedAgentId ?? null,
        weightKg: input.weightKg,
        dimensions: input.dimensions ?? null,
        notes: input.notes ?? null,
        estimatedDeliveryAt,
        qrCodePayload,
        routePathHubIds,
      },
    });

    await tx.shipmentEvent.create({
      data: {
        tenantId,
        shipmentId: created.id,
        status: 'CREATED',
        location: input.senderAddress,
        hubId: input.originHubId ?? null,
        remarks: 'Shipment created and registered in system',
        updatedByUserId: actorUserId,
      },
    });

    return created;
  });

  await Promise.all([
    recordAuditLog({
      tenantId,
      actorUserId,
      action: 'SHIPMENT_CREATED',
      resourceType: 'Shipment',
      resourceId: shipment.id,
      metadata: { trackingId: shipment.trackingId },
      ipAddress,
    }),
    sendShipmentStatusNotifications({
      tenantId,
      shipmentId: shipment.id,
      trackingId: shipment.trackingId,
      status: 'CREATED',
      location: input.senderAddress,
      recipientName: input.recipientName,
      recipientEmail: input.recipientEmail,
      recipientPhone: input.recipientPhone,
    }),
  ]);

  await appCache.del(`analytics:${tenantId}`);
  return shipment;
}

export async function assignAgentToShipment(
  tenantId: string,
  shipmentId: string,
  agentId: string,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const [shipment, agent] = await Promise.all([
    prisma.shipment.findFirst({ where: { id: shipmentId, tenantId } }),
    prisma.agent.findFirst({
      where: { id: agentId, tenantId },
      include: { user: { select: { name: true } } },
    }),
  ]);

  if (!shipment) throw new AppError(404, 'Shipment not found', 'SHIPMENT_NOT_FOUND');
  if (!agent) throw new AppError(404, 'Delivery agent not found in tenant', 'AGENT_NOT_FOUND');

  const updated = await prisma.shipment.update({
    where: { id: shipmentId },
    data: { assignedAgentId: agentId },
    include: {
      assignedAgent: {
        include: { user: { select: { id: true, name: true, phone: true } } },
      },
    },
  });

  await recordAuditLog({
    tenantId,
    actorUserId,
    action: 'SHIPMENT_AGENT_ASSIGNED',
    resourceType: 'Shipment',
    resourceId: shipmentId,
    metadata: { agentId, agentName: agent.user.name },
    ipAddress,
  });

  return updated;
}

export async function assignHubToShipment(
  tenantId: string,
  shipmentId: string,
  hubId: string,
  remarks: string | undefined,
  actorUserId: string,
  ipAddress?: string | null,
) {
  const [shipment, hub] = await Promise.all([
    prisma.shipment.findFirst({ where: { id: shipmentId, tenantId } }),
    prisma.hub.findFirst({ where: { id: hubId, tenantId } }),
  ]);

  if (!shipment) throw new AppError(404, 'Shipment not found', 'SHIPMENT_NOT_FOUND');
  if (!hub) throw new AppError(404, 'Hub not found in tenant', 'HUB_NOT_FOUND');

  const updated = await prisma.$transaction(async (tx) => {
    const s = await tx.shipment.update({
      where: { id: shipmentId },
      data: {
        currentHubId: hub.id,
        currentStatus: 'AT_SORTING_FACILITY',
      },
    });

    await tx.shipmentEvent.create({
      data: {
        tenantId,
        shipmentId,
        status: 'AT_SORTING_FACILITY',
        location: `${hub.name} (${hub.city})`,
        latitude: hub.latitude,
        longitude: hub.longitude,
        hubId: hub.id,
        remarks: remarks ?? `Arrived at ${hub.name}`,
        updatedByUserId: actorUserId,
      },
    });

    return s;
  });

  await recordAuditLog({
    tenantId,
    actorUserId,
    action: 'SHIPMENT_HUB_ASSIGNED',
    resourceType: 'Shipment',
    resourceId: shipmentId,
    metadata: { hubId: hub.id, hubCode: hub.code },
    ipAddress,
  });

  return updated;
}

export async function updateShipmentStatus(
  tenantId: string,
  shipmentId: string,
  input: z.infer<typeof updateShipmentStatusSchema>,
  auth: AuthContext,
  ipAddress?: string | null,
) {
  const shipment = await prisma.shipment.findFirst({ where: { id: shipmentId, tenantId } });
  if (!shipment) {
    throw new AppError(404, 'Shipment not found', 'SHIPMENT_NOT_FOUND');
  }

  if (auth.role === 'DELIVERY_AGENT') {
    const agent = await prisma.agent.findUnique({ where: { userId: auth.userId } });
    if (!agent || shipment.assignedAgentId !== agent.id) {
      throw new AppError(403, 'You are not assigned to this shipment', 'FORBIDDEN');
    }
  }

  if (!isValidStatusTransition(shipment.currentStatus, input.status)) {
    throw new AppError(
      400,
      `Invalid status transition from ${shipment.currentStatus} to ${input.status}`,
      'INVALID_STATUS_TRANSITION',
    );
  }

  if (input.hubId) {
    const hub = await prisma.hub.findFirst({ where: { id: input.hubId, tenantId } });
    if (!hub) throw new AppError(404, 'Hub not found in tenant', 'HUB_NOT_FOUND');
  }

  const deliveredAt = input.status === 'DELIVERED' ? new Date() : shipment.deliveredAt;

  const updated = await prisma.$transaction(async (tx) => {
    const s = await tx.shipment.update({
      where: { id: shipmentId },
      data: {
        currentStatus: input.status,
        currentHubId: input.hubId !== undefined ? input.hubId : shipment.currentHubId,
        deliveredAt,
      },
    });

    const event = await tx.shipmentEvent.create({
      data: {
        tenantId,
        shipmentId,
        status: input.status,
        location: input.location,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        hubId: input.hubId ?? null,
        remarks: input.remarks ?? null,
        updatedByUserId: auth.userId,
      },
    });

    return { shipment: s, event };
  });

  await Promise.all([
    recordAuditLog({
      tenantId,
      actorUserId: auth.userId,
      action: 'SHIPMENT_STATUS_UPDATED',
      resourceType: 'Shipment',
      resourceId: shipmentId,
      metadata: { status: input.status, location: input.location },
      ipAddress,
    }),
    sendShipmentStatusNotifications({
      tenantId,
      shipmentId,
      trackingId: shipment.trackingId,
      status: input.status,
      location: input.location,
      recipientName: shipment.recipientName,
      recipientEmail: shipment.recipientEmail,
      recipientPhone: shipment.recipientPhone,
    }),
  ]);

  await Promise.all([
    appCache.del(`track:${shipment.trackingId}`),
    appCache.del(`analytics:${tenantId}`),
  ]);

  return updated;
}

export async function attachProofOfDelivery(
  tenantId: string,
  shipmentId: string,
  file: Express.Multer.File,
  auth: AuthContext,
  ipAddress?: string | null,
) {
  const shipment = await prisma.shipment.findFirst({ where: { id: shipmentId, tenantId } });
  if (!shipment) {
    throw new AppError(404, 'Shipment not found', 'SHIPMENT_NOT_FOUND');
  }

  if (shipment.currentStatus !== 'DELIVERED') {
    throw new AppError(
      400,
      'Proof of delivery can only be uploaded once the shipment is DELIVERED',
      'POD_REQUIRES_DELIVERED',
    );
  }

  if (auth.role === 'DELIVERY_AGENT') {
    const agent = await prisma.agent.findUnique({ where: { userId: auth.userId } });
    if (!agent || shipment.assignedAgentId !== agent.id) {
      throw new AppError(403, 'You are not assigned to this shipment', 'FORBIDDEN');
    }
  }

  const publicUrl = `/api/track/${shipment.trackingId}/pod`;

  const updated = await prisma.shipment.update({
    where: { id: shipmentId },
    data: {
      proofOfDeliveryUrl: publicUrl,
      proofOfDeliveryMime: file.mimetype,
      proofOfDeliveryData: new Uint8Array(file.buffer),
    },
    select: {
      id: true,
      trackingId: true,
      proofOfDeliveryUrl: true,
      proofOfDeliveryMime: true,
      currentStatus: true,
    },
  });

  await Promise.all([
    recordAuditLog({
      tenantId,
      actorUserId: auth.userId,
      action: 'SHIPMENT_POD_UPLOADED',
      resourceType: 'Shipment',
      resourceId: shipmentId,
      metadata: { originalName: file.originalname, mime: file.mimetype, size: file.size },
      ipAddress,
    }),
    appCache.del(`track:${shipment.trackingId}`),
  ]);

  return updated;
}

export async function getShipmentQrCode(tenantId: string, shipmentId: string) {
  const shipment = await prisma.shipment.findFirst({
    where: { id: shipmentId, tenantId },
    select: {
      id: true,
      trackingId: true,
      qrCodePayload: true,
      recipientName: true,
      recipientAddress: true,
    },
  });
  if (!shipment) {
    throw new AppError(404, 'Shipment not found', 'SHIPMENT_NOT_FOUND');
  }

  const trackingUrl = buildPublicTrackingUrl(shipment.trackingId);
  const payload = shipment.qrCodePayload || trackingUrl;
  const qrDataUrl = await QRCode.toDataURL(payload, { width: 280, margin: 2 });

  return {
    trackingId: shipment.trackingId,
    trackingUrl,
    payload,
    qrDataUrl,
    recipientName: shipment.recipientName,
    recipientAddress: shipment.recipientAddress,
  };
}

export async function lookupShipmentByTrackingId(tenantId: string, rawTrackingId: string) {
  const trackingId = rawTrackingId.trim().toUpperCase();
  const shipment = await prisma.shipment.findFirst({
    where: { trackingId, tenantId },
    include: {
      originHub: { select: { id: true, name: true, code: true, city: true } },
      currentHub: { select: { id: true, name: true, code: true, city: true } },
      destinationHub: { select: { id: true, name: true, code: true, city: true } },
      assignedAgent: {
        select: {
          id: true,
          vehicleType: true,
          user: { select: { id: true, name: true, phone: true } },
        },
      },
    },
  });

  if (!shipment) {
    throw new AppError(404, 'Shipment not found', 'SHIPMENT_NOT_FOUND');
  }

  return {
    shipment,
    validNextStatuses: getValidNextStatuses(shipment.currentStatus),
  };
}

export async function getOptimizedRouteForShipment(tenantId: string, shipmentId: string) {
  const shipment = await prisma.shipment.findFirst({
    where: { id: shipmentId, tenantId },
    select: { id: true, trackingId: true, originHubId: true, destinationHubId: true },
  });

  if (!shipment) {
    throw new AppError(404, 'Shipment not found', 'SHIPMENT_NOT_FOUND');
  }

  if (!shipment.originHubId || !shipment.destinationHubId) {
    throw new AppError(
      400,
      'Shipment requires both originHubId and destinationHubId to optimize route',
      'HUBS_REQUIRED',
    );
  }

  const hubs = await prisma.hub.findMany({
    where: { tenantId, isActive: true },
    select: { id: true, name: true, code: true, city: true, latitude: true, longitude: true },
  });

  return optimizeHubRoute(hubs, shipment.originHubId, shipment.destinationHubId);
}
