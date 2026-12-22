import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import { recordAuditLog } from '../../utils/audit';
import { AppError } from '../../utils/errors';
import { signAccessToken } from '../../utils/jwt';
import { sendEmail } from '../../utils/mailer';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from './auth.schema';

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

function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

export async function requestPasswordResetOtp(
  input: ForgotPasswordInput,
  ipAddress?: string | null,
) {
  const email = input.email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, tenantId: true, isActive: true },
  });

  // Always return a generic message to avoid user enumeration
  const genericResponse = {
    message: 'If an account with that email exists, a 6-digit OTP has been sent.',
  };

  if (!user || !user.isActive) {
    return genericResponse;
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const otpHash = hashOtp(otp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.passwordResetOtp.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    await tx.passwordResetOtp.create({
      data: {
        userId: user.id,
        otpHash,
        expiresAt,
      },
    });
  });

  const emailResult = await sendEmail({
    toEmail: user.email,
    toName: user.name,
    subject: 'Trackora Password Reset OTP',
    text: `Hi ${user.name}, your Trackora password reset OTP is ${otp}. It expires in 10 minutes.`,
    html: `<p>Hi <strong>${user.name}</strong>,</p><p>Your Trackora password reset OTP is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px;">${otp}</p><p>This code expires in 10 minutes. If you did not request this, you can safely ignore this email.</p>`,
  });

  if (emailResult.status === 'SIMULATED' && env.NODE_ENV === 'development') {
    console.info(`[DEV OTP] Password reset OTP for ${user.email}: ${otp}`);
  }

  await recordAuditLog({
    tenantId: user.tenantId,
    actorUserId: user.id,
    action: 'PASSWORD_RESET_OTP_REQUESTED',
    resourceType: 'User',
    resourceId: user.id,
    metadata: { emailProvider: emailResult.provider, deliveryStatus: emailResult.status },
    ipAddress,
  });

  return genericResponse;
}

export async function resetPasswordWithOtp(
  input: ResetPasswordInput,
  ipAddress?: string | null,
) {
  const email = input.email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, tenantId: true, isActive: true },
  });

  if (!user || !user.isActive) {
    throw new AppError(400, 'Invalid or expired OTP', 'INVALID_OTP');
  }

  const record = await prisma.passwordResetOtp.findFirst({
    where: {
      userId: user.id,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!record || record.attempts >= 5) {
    throw new AppError(400, 'Invalid or expired OTP', 'INVALID_OTP');
  }

  const candidateHash = Buffer.from(hashOtp(input.otp), 'hex');
  const storedHash = Buffer.from(record.otpHash, 'hex');
  const isMatch =
    candidateHash.length === storedHash.length &&
    crypto.timingSafeEqual(candidateHash, storedHash);

  if (!isMatch) {
    await prisma.passwordResetOtp.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    throw new AppError(400, 'Invalid or expired OTP', 'INVALID_OTP');
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 10);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });
    await tx.passwordResetOtp.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
  });

  await recordAuditLog({
    tenantId: user.tenantId,
    actorUserId: user.id,
    action: 'PASSWORD_RESET_COMPLETED',
    resourceType: 'User',
    resourceId: user.id,
    ipAddress,
  });

  return { message: 'Password has been reset successfully. You can now sign in.' };
}
