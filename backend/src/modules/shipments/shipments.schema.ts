import { z } from 'zod';
import { phone10DigitSchema } from '../../utils/validators';

export const shipmentStatusEnum = z.enum([
  'CREATED',
  'PICKED_UP',
  'AT_SORTING_FACILITY',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED',
  'RETRY',
  'RETURNED',
]);

export const createShipmentSchema = z.object({
  senderName: z.string().trim().min(2).max(120),
  senderEmail: z.string().trim().email('Invalid sender email address').optional().nullable(),
  senderPhone: phone10DigitSchema,
  senderAddress: z.string().trim().min(4).max(300),
  recipientName: z.string().trim().min(2).max(120),
  recipientEmail: z.string().trim().email('Invalid recipient email address').optional().nullable(),
  recipientPhone: phone10DigitSchema,
  recipientAddress: z.string().trim().min(4).max(300),
  originHubId: z.string().cuid().optional().nullable(),
  destinationHubId: z.string().cuid().optional().nullable(),
  assignedAgentId: z.string().cuid().optional().nullable(),
  customerId: z.string().cuid().optional().nullable(),
  weightKg: z.number().positive().max(10000).default(1.0),
  dimensions: z.string().trim().max(80).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  estimatedDeliveryAt: z.string().datetime().optional().nullable(),
});

export const assignAgentSchema = z.object({
  agentId: z.string().cuid(),
});

export const assignHubSchema = z.object({
  hubId: z.string().cuid(),
  remarks: z.string().trim().max(300).optional(),
});

export const updateShipmentStatusSchema = z.object({
  status: shipmentStatusEnum,
  location: z.string().trim().min(2).max(200),
  hubId: z.string().cuid().optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const trackingIdParamSchema = z.object({
  trackingId: z.string().trim().min(3).max(60),
});
