import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  assignPlanHandler,
  createPlanHandler,
  createTenantHandler,
  listAuditLogsHandler,
  listPlansHandler,
  listTenantsHandler,
  platformOverviewHandler,
  updatePlanHandler,
  updateTenantHandler,
} from './admin.controller';
import {
  assignPlanSchema,
  createPlanSchema,
  createTenantSchema,
  listAuditLogsQuerySchema,
  updatePlanSchema,
  updateTenantSchema,
} from './admin.schema';

export const adminRouter = Router();

adminRouter.use(authenticate, authorizeRoles('SUPER_ADMIN'));

adminRouter.get('/overview', platformOverviewHandler);
adminRouter.get(
  '/audit-logs',
  validate({ query: listAuditLogsQuerySchema }),
  listAuditLogsHandler,
);
adminRouter.get('/plans', listPlansHandler);
adminRouter.post('/plans', validate({ body: createPlanSchema }), createPlanHandler);
adminRouter.patch('/plans/:id', validate({ body: updatePlanSchema }), updatePlanHandler);

adminRouter.get('/tenants', listTenantsHandler);
adminRouter.post('/tenants', validate({ body: createTenantSchema }), createTenantHandler);
adminRouter.patch('/tenants/:id', validate({ body: updateTenantSchema }), updateTenantHandler);
adminRouter.post('/tenants/:id/assign-plan', validate({ body: assignPlanSchema }), assignPlanHandler);
