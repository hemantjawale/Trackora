import type { AuthContext } from '../middleware/auth';
import { AppError } from './errors';

export function resolveTenantId(auth: AuthContext, explicitTenantId?: string): string {
  if (auth.role === 'SUPER_ADMIN') {
    const target = explicitTenantId || auth.tenantId;
    if (!target) {
      throw new AppError(400, 'tenantId is required for Super Admin scoped queries', 'TENANT_REQUIRED');
    }
    return target;
  }

  if (!auth.tenantId) {
    throw new AppError(403, 'Tenant context missing on user account', 'TENANT_REQUIRED');
  }

  return auth.tenantId;
}
