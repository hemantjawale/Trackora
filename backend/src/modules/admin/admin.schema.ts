import { z } from 'zod';
import { phone10DigitSchema } from '../../utils/validators';

export const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/)
    .min(2)
    .max(60),
  description: z.string().trim().max(300).optional(),
  priceMonthly: z.number().min(0),
  maxShipmentsPerMonth: z.number().int().positive(),
  maxHubs: z.number().int().positive(),
  maxAgents: z.number().int().positive(),
  features: z.array(z.string().trim().min(1)).default([]),
  isActive: z.boolean().default(true),
});

export const updatePlanSchema = createPlanSchema.partial();

export const createTenantSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/)
    .min(2)
    .max(60),
  contactEmail: z.string().trim().email(),
  contactPhone: phone10DigitSchema.optional(),
  address: z.string().trim().max(250).optional(),
  planId: z.string().cuid().optional(),
  adminName: z.string().trim().min(2).max(100),
  adminEmail: z.string().trim().email(),
  adminPassword: z.string().min(8).max(100),
});

export const updateTenantSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  contactEmail: z.string().trim().email().optional(),
  contactPhone: phone10DigitSchema.optional().nullable(),
  address: z.string().trim().max(250).optional().nullable(),
  isActive: z.boolean().optional(),
  planId: z.string().cuid().optional().nullable(),
});

export const assignPlanSchema = z.object({
  planId: z.string().cuid(),
});

export const listAuditLogsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(5),
  action: z.string().trim().max(80).optional(),
  search: z.string().trim().max(120).optional(),
});
