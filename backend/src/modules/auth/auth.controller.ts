import type { NextFunction, Request, Response } from 'express';
import {
  getCurrentUserProfile,
  loginUser,
  registerAccount,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
} from './auth.service';

export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await loginUser(req.body, req.ip);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await registerAccount(req.body, req.ip);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function meHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const profile = await getCurrentUserProfile(req.auth!.userId);
    res.status(200).json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
}

export async function forgotPasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await requestPasswordResetOtp(req.body, req.ip);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function resetPasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await resetPasswordWithOtp(req.body, req.ip);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
