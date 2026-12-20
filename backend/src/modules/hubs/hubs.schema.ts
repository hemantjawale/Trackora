import { z } from 'zod';

export const createHubSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]+$/, 'Hub code may only contain uppercase letters, numbers, and hyphens')
    .min(2)
    .max(20),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().max(80).optional(),
  address: z.string().trim().min(4).max(250),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export const updateHubSchema = createHubSchema.partial().extend({
  isActive: z.boolean().optional(),
});
