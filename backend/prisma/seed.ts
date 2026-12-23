import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/db';

async function main() {
  const starterPlan = await prisma.subscriptionPlan.upsert({
    where: { slug: 'starter' },
    update: { priceMonthly: 1999 },
    create: {
      name: 'Starter',
      slug: 'starter',
      description: 'Ideal for growing regional courier operators',
      priceMonthly: 1999,
      maxShipmentsPerMonth: 1000,
      maxHubs: 5,
      maxAgents: 25,
      features: ['Public Tracking', 'Email Notifications', 'QR Labels'],
    },
  });

  const enterprisePlan = await prisma.subscriptionPlan.upsert({
    where: { slug: 'enterprise' },
    update: { priceMonthly: 7999 },
    create: {
      name: 'Enterprise',
      slug: 'enterprise',
      description: 'Unlimited scale with route optimization and live GPS tracking',
      priceMonthly: 7999,
      maxShipmentsPerMonth: 50000,
      maxHubs: 100,
      maxAgents: 500,
      features: ['Route Optimization', 'Live GPS', 'Priority Support', 'Analytics'],
    },
  });

  const passwordHash = await bcrypt.hash('Password123!', 10);

  await prisma.user.upsert({
    where: { email: 'superadmin@trackora.io' },
    update: {},
    create: {
      name: 'Platform Super Admin',
      email: 'superadmin@trackora.io',
      passwordHash,
      role: 'SUPER_ADMIN',
    },
  });

  const swiftTenant = await prisma.tenant.upsert({
    where: { slug: 'swiftline-express' },
    update: {},
    create: {
      name: 'SwiftLine Express',
      slug: 'swiftline-express',
      contactEmail: 'ops@swiftline.io',
      contactPhone: '+91-9820011223',
      address: 'Andheri East, Mumbai, MH',
      planId: enterprisePlan.id,
    },
  });

  await prisma.tenant.upsert({
    where: { slug: 'metrodrop-logistics' },
    update: {},
    create: {
      name: 'MetroDrop Logistics',
      slug: 'metrodrop-logistics',
      contactEmail: 'hello@metrodrop.io',
      contactPhone: '+91-9811122334',
      address: 'Connaught Place, New Delhi',
      planId: starterPlan.id,
    },
  });

  const tenantAdmin = await prisma.user.upsert({
    where: { email: 'admin@swiftline.io' },
    update: {},
    create: {
      tenantId: swiftTenant.id,
      name: 'Aarav Mehta',
      email: 'admin@swiftline.io',
      passwordHash,
      role: 'TENANT_ADMIN',
      phone: '+91-9820011223',
    },
  });

  const hubBom = await prisma.hub.upsert({
    where: { tenantId_code: { tenantId: swiftTenant.id, code: 'BOM-HUB' } },
    update: {},
    create: {
      tenantId: swiftTenant.id,
      name: 'Mumbai Central Hub',
      code: 'BOM-HUB',
      city: 'Mumbai',
      state: 'Maharashtra',
      address: 'Andheri East Logistics Park, Mumbai',
      latitude: 19.1136,
      longitude: 72.8697,
    },
  });

  const hubPnq = await prisma.hub.upsert({
    where: { tenantId_code: { tenantId: swiftTenant.id, code: 'PNQ-HUB' } },
    update: {},
    create: {
      tenantId: swiftTenant.id,
      name: 'Pune Sorting Hub',
      code: 'PNQ-HUB',
      city: 'Pune',
      state: 'Maharashtra',
      address: 'Chakan Industrial Corridor, Pune',
      latitude: 18.7606,
      longitude: 73.8636,
    },
  });

  const hubBlr = await prisma.hub.upsert({
    where: { tenantId_code: { tenantId: swiftTenant.id, code: 'BLR-HUB' } },
    update: {},
    create: {
      tenantId: swiftTenant.id,
      name: 'Bengaluru South Hub',
      code: 'BLR-HUB',
      city: 'Bengaluru',
      state: 'Karnataka',
      address: 'Electronic City Phase 1, Bengaluru',
      latitude: 12.8452,
      longitude: 77.6602,
    },
  });

  const agentUser = await prisma.user.upsert({
    where: { email: 'agent@swiftline.io' },
    update: {},
    create: {
      tenantId: swiftTenant.id,
      name: 'Rohan Kulkarni',
      email: 'agent@swiftline.io',
      passwordHash,
      role: 'DELIVERY_AGENT',
      phone: '+91-9890044556',
    },
  });

  const agent = await prisma.agent.upsert({
    where: { userId: agentUser.id },
    update: {},
    create: {
      tenantId: swiftTenant.id,
      userId: agentUser.id,
      hubId: hubPnq.id,
      vehicleType: 'Cargo Van',
      vehicleNumber: 'MH-12-TR-4401',
      isAvailable: true,
      currentLat: 18.5204,
      currentLng: 73.8567,
      lastLocationAt: new Date(),
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: 'customer@trackora.io' },
    update: {},
    create: {
      tenantId: swiftTenant.id,
      name: 'Priya Sharma',
      email: 'customer@trackora.io',
      passwordHash,
      role: 'CUSTOMER',
      phone: '+91-9765432100',
    },
  });

  const demoPodPath = path.resolve(__dirname, '../../frontend/public/proof_of_delivery.jpeg');
  const demoPodBytes = fs.existsSync(demoPodPath)
    ? new Uint8Array(fs.readFileSync(demoPodPath))
    : null;

  const sampleShipment = await prisma.shipment.upsert({
    where: { trackingId: 'TRK-DEMO-1001' },
    update: demoPodBytes
      ? {
          proofOfDeliveryUrl: '/api/track/TRK-DEMO-1001/pod',
          proofOfDeliveryMime: 'image/jpeg',
          proofOfDeliveryData: demoPodBytes,
        }
      : {},
    create: {
      tenantId: swiftTenant.id,
      trackingId: 'TRK-DEMO-1001',
      customerId: customer.id,
      senderName: 'TechGear India',
      senderEmail: 'dispatch@techgear.in',
      senderPhone: '+91-9820099887',
      senderAddress: 'Lower Parel, Mumbai',
      recipientName: 'Priya Sharma',
      recipientEmail: 'customer@trackora.io',
      recipientPhone: '+91-9765432100',
      recipientAddress: 'Koregaon Park, Pune',
      originHubId: hubBom.id,
      currentHubId: hubPnq.id,
      destinationHubId: hubPnq.id,
      assignedAgentId: agent.id,
      currentStatus: 'OUT_FOR_DELIVERY',
      weightKg: 2.4,
      dimensions: '30x20x15 cm',
      estimatedDeliveryAt: new Date(Date.now() + 4 * 3600 * 1000),
      routePathHubIds: [hubBom.id, hubPnq.id],
      qrCodePayload: JSON.stringify({ trackingId: 'TRK-DEMO-1001', tenantId: swiftTenant.id }),
    },
  });

  const existingEvents = await prisma.shipmentEvent.count({
    where: { shipmentId: sampleShipment.id },
  });

  if (existingEvents === 0) {
    await prisma.shipmentEvent.createMany({
      data: [
        {
          tenantId: swiftTenant.id,
          shipmentId: sampleShipment.id,
          status: 'CREATED',
          location: 'Lower Parel, Mumbai',
          hubId: hubBom.id,
          remarks: 'Order created by sender',
          updatedByUserId: tenantAdmin.id,
        },
        {
          tenantId: swiftTenant.id,
          shipmentId: sampleShipment.id,
          status: 'IN_TRANSIT',
          location: 'Mumbai-Pune Expressway',
          hubId: hubBom.id,
          remarks: 'Dispatched from Mumbai Central Hub',
          updatedByUserId: tenantAdmin.id,
        },
        {
          tenantId: swiftTenant.id,
          shipmentId: sampleShipment.id,
          status: 'OUT_FOR_DELIVERY',
          location: 'Koregaon Park, Pune',
          latitude: 18.5362,
          longitude: 73.894,
          hubId: hubPnq.id,
          remarks: 'Assigned to delivery agent Rohan Kulkarni',
          updatedByUserId: agentUser.id,
        },
      ],
    });
  }

  console.log('Seeded Trackora PostgreSQL database successfully.', {
    hubs: [hubBom.code, hubPnq.code, hubBlr.code],
    demoTrackingId: sampleShipment.trackingId,
  });
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
