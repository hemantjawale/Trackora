import { z } from 'zod';
import { phone10DigitSchema } from '../../utils/validators';

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6),
});

export const registerSchema = z.discriminatedUnion('accountType', [
  z.object({
    accountType: z.literal('CUSTOMER'),
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email(),
    password: z.string().min(8).max(100),
    phone: phone10DigitSchema.optional(),
  }),
  z.object({
    accountType: z.literal('COURIER_TENANT'),
    companyName: z.string().trim().min(2).max(120),
    companySlug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
      .min(2)
      .max(60),
    contactPhone: phone10DigitSchema.optional(),
    address: z.string().trim().max(250).optional(),
    adminName: z.string().trim().min(2).max(100),
    email: z.string().trim().email(),
    password: z.string().min(8).max(100),
  }),
]);

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
