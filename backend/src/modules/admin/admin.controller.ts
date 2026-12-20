import type { NextFunction, Request, Response } from 'express';
import {
  assignPlanToTenant,
  createPlan,
  createTenantWithAdmin,
  getPlatformOverview,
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
