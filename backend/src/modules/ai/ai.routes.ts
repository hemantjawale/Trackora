import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import type { ShipmentStatus } from '../../generated/prisma/enums';
import { validate } from '../../middleware/validate';
import { getValidNextStatuses } from '../../utils/shipmentTransitions';

export const aiChatSchema = z.object({
  message: z.string().trim().min(1).max(800),
  trackingId: z.string().trim().max(60).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().max(1500),
      }),
    )
    .max(10)
    .optional(),
});

const STATUS_LABELS: Record<ShipmentStatus, string> = {
  CREATED: 'Created',
  PICKED_UP: 'Picked Up',
  AT_SORTING_FACILITY: 'At Sorting Facility',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  FAILED: 'Failed',
  RETRY: 'Retry',
  RETURNED: 'Returned',
  FAILED_RETRY_RETURNED: 'Failed / Retry / Returned',
};

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

export const aiRouter = Router();

function extractTrackingId(explicitId?: string, message?: string): string | null {
  if (explicitId && explicitId.trim()) {
    return explicitId.trim().toUpperCase();
  }
  const match = message?.match(/\bTRK-[A-Z0-9-]{4,24}\b/i);
  return match ? match[0].toUpperCase() : null;
}

aiRouter.post('/chat', aiLimiter, validate({ body: aiChatSchema }), async (req, res, next) => {
  try {
    const { message, trackingId, history = [] } = req.body as z.infer<typeof aiChatSchema>;
    const resolvedTrackingId = extractTrackingId(trackingId, message);

    let shipmentContext = 'No tracking ID was provided in this message.';
    if (resolvedTrackingId) {
      const shipment = await prisma.shipment.findUnique({
        where: { trackingId: resolvedTrackingId },
        select: {
          trackingId: true,
          currentStatus: true,
          estimatedDeliveryAt: true,
          deliveredAt: true,
          proofOfDeliveryUrl: true,
          weightKg: true,
          tenant: { select: { name: true } },
          originHub: { select: { name: true, code: true, city: true } },
          currentHub: { select: { name: true, code: true, city: true } },
          destinationHub: { select: { name: true, code: true, city: true } },
          assignedAgent: {
            select: {
              vehicleType: true,
              currentLat: true,
              currentLng: true,
              user: { select: { name: true } },
            },
          },
          events: {
            orderBy: { createdAt: 'desc' },
            take: 6,
            select: {
              status: true,
              location: true,
              remarks: true,
              createdAt: true,
            },
          },
        },
      });

      if (shipment) {
        const isOutForDelivery = shipment.currentStatus === 'OUT_FOR_DELIVERY';
        const validNext = getValidNextStatuses(shipment.currentStatus).map(
          (s) => STATUS_LABELS[s] ?? s,
        );

        shipmentContext = JSON.stringify(
          {
            trackingId: shipment.trackingId,
            carrier: shipment.tenant.name,
            currentStatus: STATUS_LABELS[shipment.currentStatus] ?? shipment.currentStatus,
            validNextSteps: validNext.length > 0 ? validNext : ['None (Terminal state)'],
            estimatedDelivery: shipment.estimatedDeliveryAt
              ? shipment.estimatedDeliveryAt.toISOString()
              : null,
            deliveredAt: shipment.deliveredAt ? shipment.deliveredAt.toISOString() : null,
            proofOfDeliveryUploaded: Boolean(shipment.proofOfDeliveryUrl),
            weightKg: shipment.weightKg,
            originHub: shipment.originHub,
            currentHub: shipment.currentHub,
            destinationHub: shipment.destinationHub,
            liveCourierGpsAvailable:
              isOutForDelivery &&
              shipment.assignedAgent?.currentLat != null &&
              shipment.assignedAgent?.currentLng != null,
            assignedCourier: isOutForDelivery ? shipment.assignedAgent?.user.name : null,
            vehicleType: isOutForDelivery ? shipment.assignedAgent?.vehicleType : null,
            recentEvents: shipment.events.map((ev) => ({
              status: STATUS_LABELS[ev.status] ?? ev.status,
              location: ev.location,
              remarks: ev.remarks,
              timestamp: ev.createdAt.toISOString(),
            })),
          },
          null,
          2,
        );
      } else {
        shipmentContext = `No shipment found in Trackora for tracking ID "${resolvedTrackingId}".`;
      }
    }

    const systemPrompt = [
      'You are Trackora AI, a concise, accurate courier tracking and logistics assistant.',
      'Rules:',
      '1. Ground every shipment answer strictly in the LIVE SHIPMENT CONTEXT below. Never invent tracking IDs, dates, hubs, or statuses.',
      '2. Keep replies brief (2-4 sentences or short bullet points) and easy to read in a small chat widget. Avoid wide tables.',
      '3. Format dates/times in a friendly readable way (e.g. "Dec 22, 8:30 PM"). Never output raw JSON or internal database IDs.',
      '4. If the user asks about "my parcel" without giving a tracking ID, politely ask them to share their TRK-... tracking ID (e.g. TRK-DEMO-1001).',
      '5. Platform facts: Live courier GPS is only visible when Out for Delivery. Proof of Delivery can only be uploaded once Delivered. Support email is support@trackora.io.',
      '6. Valid lifecycle: Created -> Picked Up -> At Sorting Facility -> In Transit (loops back to At Sorting Facility or moves to Out for Delivery) -> Delivered (or Failed -> Retry -> Out for Delivery / Returned). Delivered can also transition to Returned.',
      '',
      'LIVE SHIPMENT CONTEXT:',
      shipmentContext,
    ].join('\n');

    if (!env.GROQ_API_KEY) {
      res.status(200).json({
        success: true,
        data: {
          reply: resolvedTrackingId
            ? `Trackora AI key is not configured yet. Please view live updates for **${resolvedTrackingId}** on the tracking page.`
            : 'Trackora AI is ready once `GROQ_API_KEY` is configured.',
          provider: 'fallback',
        },
      });
      return;
    }

    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.GROQ_MODEL,
        temperature: 0.2,
        max_tokens: 800,
        messages: [
          { role: 'system', content: systemPrompt },
          ...history.map((h) => ({ role: h.role, content: h.content })),
          { role: 'user', content: message },
        ],
      }),
    });

    if (!groqRes.ok) {
      const errText = await groqRes.text().catch(() => '');
      console.error('Groq API error:', groqRes.status, errText);
      res.status(200).json({
        success: true,
        data: {
          reply:
            'Unable to reach Groq AI right now. Please check your GROQ_API_KEY or view live tracking directly on the tracking page.',
          provider: 'fallback',
        },
      });
      return;
    }

    const payload = (await groqRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const reply =
      payload.choices?.[0]?.message?.content?.trim() ||
      'Sorry, I could not generate a response.';

    res.status(200).json({
      success: true,
      data: {
        reply,
        provider: 'groq',
        model: env.GROQ_MODEL,
      },
    });
  } catch (err) {
    next(err);
  }
});
