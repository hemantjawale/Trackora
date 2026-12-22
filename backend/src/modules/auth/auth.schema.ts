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

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
