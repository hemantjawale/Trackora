import nodemailer, { type Transporter } from 'nodemailer';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import type { ShipmentStatus } from '../../generated/prisma/enums';

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return cachedTransporter;
}

const STATUS_LABELS: Record<ShipmentStatus, string> = {
  CREATED: 'Created',
  PICKED_UP: 'Picked Up',
  AT_SORTING_FACILITY: 'At Sorting Facility',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  FAILED_RETRY_RETURNED: 'Failed / Retry / Returned',
};

export async function sendShipmentStatusNotifications(params: {
  tenantId: string;
  shipmentId: string;
  trackingId: string;
  status: ShipmentStatus;
  location: string;
  recipientName: string;
  recipientEmail?: string | null;
  recipientPhone?: string | null;
}) {
  const statusLabel = STATUS_LABELS[params.status] ?? params.status;
  const subject = `Trackora Update: Shipment ${params.trackingId} is ${statusLabel}`;
  const message = `Hi ${params.recipientName}, your shipment (${params.trackingId}) status is now "${statusLabel}" at ${params.location}.`;

  if (params.recipientEmail) {
    const transporter = getTransporter();
    if (transporter) {
      try {
        const info = await transporter.sendMail({
          from: env.SMTP_FROM,
          to: params.recipientEmail,
          subject,
          text: message,
        });
        await prisma.notificationLog.create({
          data: {
            tenantId: params.tenantId,
            shipmentId: params.shipmentId,
            channel: 'EMAIL',
            recipient: params.recipientEmail,
            subject,
            message,
            status: 'SENT',
            previewUrl: nodemailer.getTestMessageUrl(info) || null,
          },
        });
      } catch (err) {
        console.error('Email notification failed:', err);
        await prisma.notificationLog.create({
          data: {
            tenantId: params.tenantId,
            shipmentId: params.shipmentId,
            channel: 'EMAIL',
            recipient: params.recipientEmail,
            subject,
            message,
            status: 'FAILED',
          },
        });
      }
    } else {
      await prisma.notificationLog.create({
        data: {
          tenantId: params.tenantId,
          shipmentId: params.shipmentId,
          channel: 'EMAIL',
          recipient: params.recipientEmail,
          subject,
          message,
          status: 'SIMULATED',
        },
      });
    }
  }

  if (params.recipientPhone) {
    await prisma.notificationLog.create({
      data: {
        tenantId: params.tenantId,
        shipmentId: params.shipmentId,
        channel: 'SMS',
        recipient: params.recipientPhone,
        message,
        status: 'SIMULATED',
      },
    });
  }
}
