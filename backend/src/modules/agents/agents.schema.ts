import { z } from 'zod';

export const createAgentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),
  phone: z.string().trim().min(6).max(20).optional(),
  hubId: z.string().cuid().optional().nullable(),
  vehicleType: z.string().trim().min(2).max(40).default('Van'),
  vehicleNumber: z.string().trim().max(30).optional().nullable(),
});

export const updateAgentSchema = z.object({
  hubId: z.string().cuid().optional().nullable(),
  vehicleType: z.string().trim().min(2).max(40).optional(),
  vehicleNumber: z.string().trim().max(30).optional().nullable(),
  isAvailable: z.boolean().optional(),
});

export const updateAgentLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
