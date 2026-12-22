import type { NextFunction, Request, Response } from 'express';
import {
  assignPlanToTenant,
  createPlan,
  createTenantWithAdmin,
  getPlatformOverview,
  listAuditLogs,
  listPlans,
  listTenants,
  updatePlan,
  updateTenant,
} from './admin.service';

export async function listPlansHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const data = await listPlans();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createPlanHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await createPlan(req.body, req.auth!.userId, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updatePlanHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await updatePlan(String(req.params.id), req.body, req.auth!.userId, req.ip);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listTenantsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const data = await listTenants();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createTenantHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await createTenantWithAdmin(req.body, req.auth!.userId, req.ip);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateTenantHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await updateTenant(String(req.params.id), req.body, req.auth!.userId, req.ip);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function assignPlanHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await assignPlanToTenant(
      String(req.params.id),
      req.body.planId,
      req.auth!.userId,
      req.ip,
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function platformOverviewHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const data = await getPlatformOverview();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listAuditLogsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 5);
    const action = typeof req.query.action === 'string' && req.query.action ? req.query.action : undefined;
    const search = typeof req.query.search === 'string' && req.query.search ? req.query.search : undefined;
    const data = await listAuditLogs({ page, limit, action, search });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
