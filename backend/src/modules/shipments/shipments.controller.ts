import type { NextFunction, Request, Response } from 'express';
import type { ShipmentStatus } from '../../generated/prisma/enums';
import { AppError } from '../../utils/errors';
import { resolveTenantId } from '../../utils/tenantScope';
import {
  assignAgentToShipment,
  assignHubToShipment,
  attachProofOfDelivery,
  createShipment,
  getOptimizedRouteForShipment,
  getShipmentById,
  getShipmentQrCode,
  listShipments,
  lookupShipmentByTrackingId,
  updateShipmentStatus,
} from './shipments.service';

export async function listShipmentsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await listShipments(tenantId, req.auth!, {
      status: req.query.status as ShipmentStatus | undefined,
      search: req.query.search as string | undefined,
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getShipmentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await getShipmentById(tenantId, String(req.params.id), req.auth!);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createShipmentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await createShipment(tenantId, req.body, req.auth!.userId, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function assignAgentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await assignAgentToShipment(
      tenantId,
      String(req.params.id),
      req.body.agentId,
      req.auth!.userId,
      req.ip,
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function assignHubHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await assignHubToShipment(
      tenantId,
      String(req.params.id),
      req.body.hubId,
      req.body.remarks,
      req.auth!.userId,
      req.ip,
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateStatusHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await updateShipmentStatus(
      tenantId,
      String(req.params.id),
      req.body,
      req.auth!,
      req.ip,
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function uploadPodHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      throw new AppError(400, 'Proof of delivery file is required', 'FILE_REQUIRED');
    }
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await attachProofOfDelivery(
      tenantId,
      String(req.params.id),
      req.file,
      req.auth!,
      req.ip,
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getQrCodeHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await getShipmentQrCode(tenantId, String(req.params.id));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getRouteHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await getOptimizedRouteForShipment(tenantId, String(req.params.id));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function lookupByTrackingIdHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await lookupShipmentByTrackingId(tenantId, String(req.params.trackingId));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
