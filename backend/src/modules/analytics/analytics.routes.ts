import { Router } from 'express';
import { prisma } from '../../config/db';
import { authenticate, authorizeRoles, requireTenantScope } from '../../middleware/auth';
import { resolveTenantId } from '../../utils/tenantScope';

export const analyticsRouter = Router();

analyticsRouter.use(authenticate, requireTenantScope, authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN'));

analyticsRouter.get('/overview', async (req, res, next) => {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);

    const [
      totalShipments,
      deliveredCount,
      failedCount,
      statusGroups,
      activeHubs,
      activeAgents,
      recentShipments,
    ] = await Promise.all([
      prisma.shipment.count({ where: { tenantId } }),
      prisma.shipment.count({ where: { tenantId, currentStatus: 'DELIVERED' } }),
      prisma.shipment.count({ where: { tenantId, currentStatus: 'FAILED_RETRY_RETURNED' } }),
      prisma.shipment.groupBy({
        by: ['currentStatus'],
        where: { tenantId },
        _count: { _all: true },
      }),
      prisma.hub.count({ where: { tenantId, isActive: true } }),
      prisma.agent.count({ where: { tenantId, isAvailable: true } }),
      prisma.shipment.findMany({
        where: { tenantId },
        take: 10,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          trackingId: true,
          recipientName: true,
          currentStatus: true,
          estimatedDeliveryAt: true,
          createdAt: true,
        },
      }),
    ]);

    const pendingCount = Math.max(0, totalShipments - deliveredCount - failedCount);

    res.status(200).json({
      success: true,
      data: {
        totalShipments,
        deliveredCount,
        pendingCount,
        failedCount,
        activeHubs,
        activeAgents,
        statusBreakdown: statusGroups.map((group) => ({
          status: group.currentStatus,
          count: group._count._all,
        })),
        recentShipments,
      },
    });
  } catch (err) {
    next(err);
  }
});
