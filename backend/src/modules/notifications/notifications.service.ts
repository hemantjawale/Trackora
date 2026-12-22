import { prisma } from '../../config/db';
import type { ShipmentStatus } from '../../generated/prisma/enums';
import { sendEmail } from '../../utils/mailer';

const STATUS_LABELS: Record<ShipmentStatus, string> = {
  CREATED: 'Created',
  PICKED_UP: 'Picked Up',
  AT_SORTING_FACILITY: 'At Sorting Facility',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  FAILED: 'Failed',
  RETRY: 'Retry Scheduled',
  RETURNED: 'Returned',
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
    const emailResult = await sendEmail({
      toEmail: params.recipientEmail,
      toName: params.recipientName,
      subject,
      text: message,
      html: `<p>Hi <strong>${params.recipientName}</strong>,</p><p>Your shipment (<code>${params.trackingId}</code>) status is now <strong>${statusLabel}</strong> at ${params.location}.</p>`,
    });

    await prisma.notificationLog.create({
      data: {
        tenantId: params.tenantId,
        shipmentId: params.shipmentId,
        channel: 'EMAIL',
        recipient: params.recipientEmail,
        subject,
        message,
        status: emailResult.status,
        previewUrl: emailResult.previewUrl ?? null,
      },
    });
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
