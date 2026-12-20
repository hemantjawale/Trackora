import bcrypt from 'bcryptjs';
import { prisma } from '../../config/db';
import { recordAuditLog } from '../../utils/audit';
import { AppError } from '../../utils/errors';
import { signAccessToken } from '../../utils/jwt';
import type { LoginInput, RegisterInput } from './auth.schema';

export async function loginUser(input: LoginInput, ipAddress?: string | null) {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    include: {
      tenant: {
        select: { id: true, name: true, slug: true, isActive: true },
      },
      agentProfile: {
        select: { id: true, hubId: true, isAvailable: true, vehicleType: true },
      },
    },
  });

  if (!user) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError(403, 'Account is deactivated', 'ACCOUNT_DISABLED');
  }

  if (user.tenant && !user.tenant.isActive) {
    throw new AppError(403, 'Courier company tenant is suspended', 'TENANT_SUSPENDED');
  }

  const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const token = signAccessToken({
    userId: user.id,
    role: user.role,
    tenantId: user.tenantId,
    email: user.email,
  });

  await recordAuditLog({
    tenantId: user.tenantId,
    actorUserId: user.id,
    action: 'USER_LOGIN',
    resourceType: 'User',
    resourceId: user.id,
    ipAddress,
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      tenant: user.tenant,
      agentProfile: user.agentProfile,
    },
  };
}

export async function registerAccount(input: RegisterInput, ipAddress?: string | null) {
  const email = input.email.toLowerCase();
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new AppError(409, 'Email is already registered', 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  if (input.accountType === 'CUSTOMER') {
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email,
        passwordHash,
        role: 'CUSTOMER',
        phone: input.phone ?? null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        tenantId: true,
      },
    });

    const token = signAccessToken({
      userId: user.id,
      role: user.role,
      tenantId: user.tenantId,
      email: user.email,
    });

    await recordAuditLog({
      actorUserId: user.id,
      action: 'CUSTOMER_REGISTERED',
      resourceType: 'User',
      resourceId: user.id,
      ipAddress,
    });

    return { token, user };
  }

  const existingTenant = await prisma.tenant.findUnique({
    where: { slug: input.companySlug },
  });
  if (existingTenant) {
    throw new AppError(409, 'Company slug is already taken', 'TENANT_SLUG_EXISTS');
  }

  const defaultPlan = await prisma.subscriptionPlan.findFirst({
    where: { isActive: true },
    orderBy: { priceMonthly: 'asc' },
  });

  const result = await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: {
        name: input.companyName,
        slug: input.companySlug,
        contactEmail: email,
        contactPhone: input.contactPhone ?? null,
        address: input.address ?? null,
        planId: defaultPlan?.id ?? null,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        isActive: true,
      },
    });

    const user = await tx.user.create({
      data: {
        tenantId: tenant.id,
        name: input.adminName,
        email,
        passwordHash,
        role: 'TENANT_ADMIN',
        phone: input.contactPhone ?? null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        tenantId: true,
      },
    });

    return { tenant, user };
  });

  const token = signAccessToken({
    userId: result.user.id,
    role: result.user.role,
    tenantId: result.user.tenantId,
    email: result.user.email,
  });

  await recordAuditLog({
    tenantId: result.tenant.id,
    actorUserId: result.user.id,
    action: 'TENANT_ONBOARDED',
    resourceType: 'Tenant',
    resourceId: result.tenant.id,
    ipAddress,
  });

  return {
    token,
    user: {
      ...result.user,
      tenant: result.tenant,
    },
  };
}

export async function getCurrentUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      tenantId: true,
      createdAt: true,
      tenant: {
        select: {
          id: true,
          name: true,
          slug: true,
          isActive: true,
          plan: {
            select: {
              id: true,
              name: true,
              slug: true,
              maxShipmentsPerMonth: true,
              maxHubs: true,
              maxAgents: true,
            },
          },
        },
      },
      agentProfile: {
        select: {
          id: true,
          hubId: true,
          vehicleType: true,
          vehicleNumber: true,
          isAvailable: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  return user;
}
