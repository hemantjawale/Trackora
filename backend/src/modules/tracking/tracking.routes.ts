import { Router } from 'express';
import { prisma } from '../../config/db';
import { appCache } from '../../utils/cache';
import { AppError } from '../../utils/errors';

export const trackingRouter = Router();

async function fetchPublicTrackingData(trackingId: string) {
  const cacheKey = `track:${trackingId}`;
  const cached = await appCache.getJson<Record<string, unknown>>(cacheKey);
  if (cached) {
    return cached;
  }

  const shipment = await prisma.shipment.findUnique({
    where: { trackingId },
    select: {
      trackingId: true,
      currentStatus: true,
      estimatedDeliveryAt: true,
      deliveredAt: true,
      weightKg: true,
      proofOfDeliveryUrl: true,
      routePathHubIds: true,
      createdAt: true,
      updatedAt: true,
      tenant: { select: { name: true, slug: true } },
      originHub: { select: { name: true, code: true, city: true, latitude: true, longitude: true } },
      currentHub: { select: { name: true, code: true, city: true, latitude: true, longitude: true } },
      destinationHub: {
        select: { name: true, code: true, city: true, latitude: true, longitude: true },
      },
      assignedAgent: {
        select: {
          vehicleType: true,
          currentLat: true,
          currentLng: true,
          lastLocationAt: true,
          user: { select: { name: true } },
        },
      },
      events: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          location: true,
          latitude: true,
          longitude: true,
          remarks: true,
          createdAt: true,
          hub: { select: { name: true, code: true, city: true } },
        },
      },
    },
  });

  if (!shipment) {
    throw new AppError(404, `No shipment found with tracking ID ${trackingId}`, 'TRACKING_NOT_FOUND');
  }

  const sanitizedShipment = {
    ...shipment,
    assignedAgent: shipment.assignedAgent
      ? {
          ...shipment.assignedAgent,
          currentLat:
            shipment.currentStatus === 'OUT_FOR_DELIVERY'
              ? shipment.assignedAgent.currentLat
              : null,
          currentLng:
            shipment.currentStatus === 'OUT_FOR_DELIVERY'
              ? shipment.assignedAgent.currentLng
              : null,
          lastLocationAt:
            shipment.currentStatus === 'OUT_FOR_DELIVERY'
              ? shipment.assignedAgent.lastLocationAt
              : null,
        }
      : null,
  };

  await appCache.setJson(cacheKey, sanitizedShipment, 10_000);
  return sanitizedShipment;
}

trackingRouter.get('/:tracking_id', async (req, res, next) => {
  try {
    const trackingId = String(req.params.tracking_id).trim().toUpperCase();
    const data = await fetchPublicTrackingData(trackingId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

trackingRouter.get('/:tracking_id/pod', async (req, res, next) => {
  try {
    const trackingId = String(req.params.tracking_id).trim().toUpperCase();
    const shipment = await prisma.shipment.findUnique({
      where: { trackingId },
      select: {
        proofOfDeliveryData: true,
        proofOfDeliveryMime: true,
      },
    });

    if (!shipment || !shipment.proofOfDeliveryData) {
      throw new AppError(404, 'Proof of delivery file not found', 'POD_NOT_FOUND');
    }

    res.setHeader('Content-Type', shipment.proofOfDeliveryMime || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(Buffer.from(shipment.proofOfDeliveryData));
  } catch (err) {
    next(err);
  }
});

trackingRouter.get('/:tracking_id/stream', async (req, res, next) => {
  try {
    const trackingId = String(req.params.tracking_id).trim().toUpperCase();
    const initial = await fetchPublicTrackingData(trackingId);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const sendSnapshot = (payload: unknown) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    sendSnapshot(initial);

    const interval = setInterval(async () => {
      try {
        const latest = await fetchPublicTrackingData(trackingId);
        sendSnapshot(latest);
      } catch {
        // Keep SSE stream alive unless client disconnects
      }
    }, 5000);

    req.on('close', () => {
      clearInterval(interval);
      res.end();
    });
  } catch (err) {
    next(err);
  }
});
