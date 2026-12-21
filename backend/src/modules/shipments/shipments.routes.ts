import { Router } from 'express';
import { authenticate, authorizeRoles, requireTenantScope } from '../../middleware/auth';
import { uploadPodMiddleware } from '../../middleware/upload';
import { validate } from '../../middleware/validate';
import {
  assignAgentHandler,
  assignHubHandler,
  createShipmentHandler,
  getQrCodeHandler,
  getRouteHandler,
  getShipmentHandler,
  listShipmentsHandler,
  lookupByTrackingIdHandler,
  updateStatusHandler,
  uploadPodHandler,
} from './shipments.controller';
import {
  assignAgentSchema,
  assignHubSchema,
  createShipmentSchema,
  trackingIdParamSchema,
  updateShipmentStatusSchema,
} from './shipments.schema';

export const shipmentRouter = Router();

shipmentRouter.use(authenticate, requireTenantScope);

shipmentRouter.get('/', listShipmentsHandler);
shipmentRouter.get(
  '/lookup/:trackingId',
  authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN', 'DELIVERY_AGENT'),
  validate({ params: trackingIdParamSchema }),
  lookupByTrackingIdHandler,
);
shipmentRouter.post(
  '/',
  authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN'),
  validate({ body: createShipmentSchema }),
  createShipmentHandler,
);
shipmentRouter.get('/:id', getShipmentHandler);
shipmentRouter.post(
  '/:id/assign-agent',
  authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN'),
  validate({ body: assignAgentSchema }),
  assignAgentHandler,
);
shipmentRouter.post(
  '/:id/assign-hub',
  authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN', 'DELIVERY_AGENT'),
  validate({ body: assignHubSchema }),
  assignHubHandler,
);
shipmentRouter.post(
  '/:id/status',
  authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN', 'DELIVERY_AGENT'),
  validate({ body: updateShipmentStatusSchema }),
  updateStatusHandler,
);
shipmentRouter.post(
  '/:id/pod',
  authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN', 'DELIVERY_AGENT'),
  uploadPodMiddleware.single('file'),
  uploadPodHandler,
);
shipmentRouter.get(
  '/:id/qr',
  authorizeRoles('SUPER_ADMIN', 'TENANT_ADMIN', 'DELIVERY_AGENT'),
  getQrCodeHandler,
);
shipmentRouter.get('/:id/route', getRouteHandler);
