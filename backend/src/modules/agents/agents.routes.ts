import { Router } from 'express';
import { authenticate, authorizeRoles, requireTenantScope } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  createAgentHandler,
  listAgentsHandler,
  updateAgentHandler,
  updateMyLocationHandler,
} from './agents.controller';
import {
  createAgentSchema,
  updateAgentLocationSchema,
  updateAgentSchema,
} from './agents.schema';

export const agentRouter = Router();

agentRouter.use(authenticate, requireTenantScope);

agentRouter.get('/', authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN'), listAgentsHandler);
agentRouter.post(
  '/',
  authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN'),
  validate({ body: createAgentSchema }),
  createAgentHandler,
);
agentRouter.patch(
  '/me/location',
  authorizeRoles('DELIVERY_AGENT'),
  validate({ body: updateAgentLocationSchema }),
  updateMyLocationHandler,
);
agentRouter.patch(
  '/:id',
  authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN'),
  validate({ body: updateAgentSchema }),
  updateAgentHandler,
);
