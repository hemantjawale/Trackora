import type { NextFunction, Request, Response } from 'express';
import { resolveTenantId } from '../../utils/tenantScope';
import { createAgent, listAgents, updateAgent, updateMyLocation } from './agents.service';

export async function listAgentsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await listAgents(tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createAgentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await createAgent(tenantId, req.body, req.auth!.userId, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateAgentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = resolveTenantId(req.auth!, req.query.tenantId as string | undefined);
    const data = await updateAgent(tenantId, String(req.params.id), req.body, req.auth!.userId, req.ip);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateMyLocationHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await updateMyLocation(req.auth!.userId, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
