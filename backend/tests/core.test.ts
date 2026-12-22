import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';

// Ensure test environment variables exist before loading config/env
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@localhost:5432/trackora?schema=public';
process.env.JWT_SECRET ??= 'test-secret-key-at-least-16-chars';

test('Route optimizer calculates Haversine distance and shortest hub path', async () => {
  const { haversineKm, optimizeHubRoute } = await import('../src/utils/routing');

  const hubs = [
    { id: 'h1', name: 'Mumbai Hub', code: 'BOM', city: 'Mumbai', latitude: 19.076, longitude: 72.8777 },
    { id: 'h2', name: 'Pune Hub', code: 'PNQ', city: 'Pune', latitude: 18.5204, longitude: 73.8567 },
    { id: 'h3', name: 'Bengaluru Hub', code: 'BLR', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946 },
  ];

  const distBomPnq = haversineKm(19.076, 72.8777, 18.5204, 73.8567);
  assert.ok(distBomPnq > 100 && distBomPnq < 150, `Expected ~120km, got ${distBomPnq}`);

  const route = optimizeHubRoute(hubs, 'h1', 'h3');
  assert.equal(route.hubIds[0], 'h1');
  assert.equal(route.hubIds[route.hubIds.length - 1], 'h3');
  assert.ok(route.totalDistanceKm > 800);
  assert.ok(route.estimatedHours >= 4);

  const sameHub = optimizeHubRoute(hubs, 'h2', 'h2');
  assert.deepEqual(sameHub.hubIds, ['h2']);
  assert.equal(sameHub.totalDistanceKm, 0);
});

test('JWT signAccessToken and verifyAccessToken round-trip payload', async () => {
  const { signAccessToken, verifyAccessToken } = await import('../src/utils/jwt');

  const token = signAccessToken({
    userId: 'user_123',
    role: 'TENANT_ADMIN',
    tenantId: 'tenant_abc',
    email: 'ops@swiftline.io',
  });

  const decoded = verifyAccessToken(token);
  assert.equal(decoded.userId, 'user_123');
  assert.equal(decoded.role, 'TENANT_ADMIN');
  assert.equal(decoded.tenantId, 'tenant_abc');
  assert.equal(decoded.email, 'ops@swiftline.io');

  assert.throws(() => verifyAccessToken('invalid.jwt.token'));
});

test('HybridCache stores, expires, and invalidates entries by key or prefix', async () => {
  const { appCache } = await import('../src/utils/cache');

  appCache.clear();
  await appCache.setJson('track:TRK-1', { status: 'CREATED' }, 5000);
  assert.deepEqual(await appCache.getJson('track:TRK-1'), { status: 'CREATED' });

  await appCache.setJson('analytics:t1', { total: 10 }, 5000);
  await appCache.delPrefix('analytics:');
  assert.equal(await appCache.getJson('analytics:t1'), null);

  await appCache.setJson('expired:key', 'old', -10);
  assert.equal(await appCache.getJson('expired:key'), null);
});

test('resolveTenantId enforces tenant isolation for non-super-admin users', async () => {
  const { resolveTenantId } = await import('../src/utils/tenantScope');

  const tenantAdmin = {
    userId: 'u1',
    role: 'TENANT_ADMIN' as const,
    tenantId: 't_own',
    email: 'admin@courier.io',
    name: 'Admin',
  };

  // Even if an explicit tenantId is passed, non-SUPER_ADMIN is locked to their own tenantId
  assert.equal(resolveTenantId(tenantAdmin, 't_other'), 't_own');

  const superAdmin = {
    userId: 'u0',
    role: 'SUPER_ADMIN' as const,
    tenantId: null,
    email: 'super@trackora.io',
    name: 'Super',
  };

  assert.equal(resolveTenantId(superAdmin, 't_target'), 't_target');
  assert.throws(() => resolveTenantId(superAdmin));
});

test('Zod shipment schemas validate 7-state lifecycle and reject invalid statuses', async () => {
  const { createShipmentSchema, updateShipmentStatusSchema } = await import(
    '../src/modules/shipments/shipments.schema'
  );

  const validShipment = createShipmentSchema.safeParse({
    senderName: 'TechGear',
    senderEmail: 'dispatch@techgear.in',
    senderPhone: '9820011223',
    senderAddress: 'Mumbai',
    recipientName: 'Priya',
    recipientEmail: 'priya@example.com',
    recipientPhone: '9765432100',
    recipientAddress: 'Pune',
    weightKg: 1.5,
  });
  assert.equal(validShipment.success, true);

  const invalidPhoneShipment = createShipmentSchema.safeParse({
    senderName: 'TechGear',
    senderPhone: '12345',
    senderAddress: 'Mumbai',
    recipientName: 'Priya',
    recipientPhone: '9765432100',
    recipientAddress: 'Pune',
  });
  assert.equal(invalidPhoneShipment.success, false);

  const invalidEmailShipment = createShipmentSchema.safeParse({
    senderName: 'TechGear',
    senderEmail: 'not-an-email',
    senderPhone: '9820011223',
    senderAddress: 'Mumbai',
    recipientName: 'Priya',
    recipientPhone: '9765432100',
    recipientAddress: 'Pune',
  });
  assert.equal(invalidEmailShipment.success, false);

  const validStatus = updateShipmentStatusSchema.safeParse({
    status: 'OUT_FOR_DELIVERY',
    location: 'Koregaon Park, Pune',
  });
  assert.equal(validStatus.success, true);

  const invalidStatus = updateShipmentStatusSchema.safeParse({
    status: 'UNKNOWN_STATE',
    location: 'Pune',
  });
  assert.equal(invalidStatus.success, false);

  const { createAgentSchema } = await import('../src/modules/agents/agents.schema');
  assert.equal(
    createAgentSchema.safeParse({
      name: 'Rohan',
      email: 'rohan@swiftline.io',
      password: 'Password123!',
      phone: '9890044556',
      vehicleType: 'Van',
    }).success,
    true,
  );
  assert.equal(
    createAgentSchema.safeParse({
      name: 'Rohan',
      email: 'rohan@swiftline.io',
      password: 'Password123!',
      phone: '12345',
      vehicleType: 'Van',
    }).success,
    false,
  );
});

test('Shipment status transition rules enforce state machine, loops, retries, and terminal states', async () => {
  const { getValidNextStatuses, isValidStatusTransition } = await import(
    '../src/utils/shipmentTransitions'
  );

  // Forward flow & sorting facility loop
  assert.deepEqual(getValidNextStatuses('CREATED'), ['PICKED_UP']);
  assert.deepEqual(getValidNextStatuses('IN_TRANSIT'), [
    'AT_SORTING_FACILITY',
    'OUT_FOR_DELIVERY',
  ]);
  assert.equal(isValidStatusTransition('IN_TRANSIT', 'AT_SORTING_FACILITY'), true);

  // Delivery retry & return exception flow
  assert.deepEqual(getValidNextStatuses('OUT_FOR_DELIVERY'), ['DELIVERED', 'FAILED']);
  assert.deepEqual(getValidNextStatuses('FAILED'), ['RETRY', 'RETURNED']);
  assert.deepEqual(getValidNextStatuses('RETRY'), ['OUT_FOR_DELIVERY', 'RETURNED']);

  // No backward transitions & terminal states
  assert.equal(isValidStatusTransition('PICKED_UP', 'CREATED'), false);
  assert.equal(isValidStatusTransition('DELIVERED', 'CREATED'), false);
  assert.equal(isValidStatusTransition('CREATED', 'DELIVERED'), false);
  // Post-delivery return & terminal state
  assert.deepEqual(getValidNextStatuses('DELIVERED'), ['RETURNED']);
  assert.equal(isValidStatusTransition('DELIVERED', 'RETURNED'), true);
  assert.deepEqual(getValidNextStatuses('RETURNED'), []);
  assert.equal(isValidStatusTransition('RETURNED', 'OUT_FOR_DELIVERY'), false);
});

test('Forgot and reset password schemas validate 6-digit OTP and password length', async () => {
  const { forgotPasswordSchema, resetPasswordSchema } = await import(
    '../src/modules/auth/auth.schema'
  );

  assert.equal(forgotPasswordSchema.safeParse({ email: 'user@trackora.io' }).success, true);
  assert.equal(forgotPasswordSchema.safeParse({ email: 'bad-email' }).success, false);

  assert.equal(
    resetPasswordSchema.safeParse({
      email: 'user@trackora.io',
      otp: '123456',
      newPassword: 'NewPassword123!',
    }).success,
    true,
  );
  assert.equal(
    resetPasswordSchema.safeParse({
      email: 'user@trackora.io',
      otp: '123',
      newPassword: 'NewPassword123!',
    }).success,
    false,
  );
});

test('AI chat schema validates user message and optional trackingId', async () => {
  const { aiChatSchema } = await import('../src/modules/ai/ai.routes');
  assert.equal(
    aiChatSchema.safeParse({
      message: 'Where is my parcel?',
      trackingId: 'TRK-DEMO-1001',
    }).success,
    true,
  );
  assert.equal(aiChatSchema.safeParse({ message: '   ' }).success, false);
});

test('Express app serves /api/health, returns 401 on protected routes, and 404 on unknown routes', async () => {
  const { createApp } = await import('../src/app');
  const app = createApp();

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = (await healthRes.json()) as { success: boolean; data: { service: string } };
    assert.equal(healthBody.success, true);
    assert.equal(healthBody.data.service, 'trackora-backend');

    const protectedRes = await fetch(`${baseUrl}/api/shipments`);
    assert.equal(protectedRes.status, 401);

    const notFoundRes = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(notFoundRes.status, 404);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
