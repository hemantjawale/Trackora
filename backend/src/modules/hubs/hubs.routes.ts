import { Router } from 'express';
import { authenticate, authorizeRoles, requireTenantScope } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  createHubHandler,
  deleteHubHandler,
  listHubsHandler,
  updateHubHandler,
} from './hubs.controller';
import { createHubSchema, updateHubSchema } from './hubs.schema';

export const hubRouter = Router();

hubRouter.use(authenticate, requireTenantScope);

hubRouter.get('/', authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN', 'DELIVERY_AGENT'), listHubsHandler);
hubRouter.post(
  '/',
  authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN'),
  validate({ body: createHubSchema }),
  createHubHandler,
);
hubRouter.patch(
  '/:id',
  authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN'),
  validate({ body: updateHubSchema }),
  updateHubHandler,
);
hubRouter.delete('/:id', authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN'), deleteHubHandler);
