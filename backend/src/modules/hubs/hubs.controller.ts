import type { NextFunction, Request, Response } from 'express';
import { resolveTenantId } from '../../utils/tenantScope';
import { createHub, deleteHub, listHubs, updateHub } from './hubs.service';

export async function listHubsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await listHubs(tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createHubHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await createHub(tenantId, req.body, req.auth!.userId, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateHubHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await updateHub(tenantId, String(req.params.id), req.body, req.auth!.userId, req.ip);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function deleteHubHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await deleteHub(tenantId, String(req.params.id), req.auth!.userId, req.ip);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
