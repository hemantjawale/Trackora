import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/db';
import type { UserRole } from '../generated/prisma/enums';
import { AppError } from '../utils/errors';
import { verifyAccessToken } from '../utils/jwt';

export interface AuthContext {
  userId: string;
  role: UserRole;
  tenantId: string | null;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Missing or invalid authorization token', 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        tenantId: true,
        isActive: true,
        tenant: {
          select: { isActive: true },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new AppError(401, 'User account is inactive or not found', 'UNAUTHORIZED');
    }

    if (user.tenantId && user.tenant && !user.tenant.isActive) {
      throw new AppError(403, 'Tenant account is suspended', 'TENANT_SUSPENDED');
    }

    req.auth = {
      userId: user.id,
      role: user.role,
      tenantId: user.tenantId,
      email: user.email,
      name: user.name,
    };

    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, 'Invalid or expired token', 'UNAUTHORIZED'));
  }
}

export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      next(new AppError(403, 'You do not have permission for this action', 'FORBIDDEN'));
      return;
    }

    next();
  };
}

export function requireTenantScope(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    return;
  }

  if (req.auth.role !== 'SUPER_ADMIN' && !req.auth.tenantId) {
    next(new AppError(403, 'Tenant context is required for this account', 'TENANT_REQUIRED'));
    return;
  }

  next();
}
