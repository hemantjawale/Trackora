import { z } from 'zod';

export const phone10DigitSchema = z
  .string()
  .trim()
  .regex(/^\d{10}$/, 'Phone number must be exactly 10 digits');
