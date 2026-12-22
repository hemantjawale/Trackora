import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import { validate } from '../../middleware/validate';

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

    let shipmentContext = 'No specific shipment tracking ID was provided.';
    if (resolvedTrackingId) {
      const shipment = await prisma.shipment.findUnique({
        where: { trackingId: resolvedTrackingId },
        select: {
          trackingId: true,
          currentStatus: true,
          estimatedDeliveryAt: true,
          deliveredAt: true,
          tenant: { select: { name: true } },
          originHub: { select: { name: true, code: true, city: true } },
          currentHub: { select: { name: true, code: true, city: true } },
          destinationHub: { select: { name: true, code: true, city: true } },
          assignedAgent: {
            select: {
              vehicleType: true,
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
        shipmentContext = JSON.stringify(
          {
            trackingId: shipment.trackingId,
            carrier: shipment.tenant.name,
            currentStatus: shipment.currentStatus,
            estimatedDeliveryAt: shipment.estimatedDeliveryAt,
            deliveredAt: shipment.deliveredAt,
            originHub: shipment.originHub,
            currentHub: shipment.currentHub,
            destinationHub: shipment.destinationHub,
            assignedAgent:
              shipment.currentStatus === 'OUT_FOR_DELIVERY' ? shipment.assignedAgent : null,
            recentEvents: shipment.events,
          },
          null,
          2,
        );
      } else {
        shipmentContext = `No shipment found for tracking ID "${resolvedTrackingId}".`;
      }
    }

    const systemPrompt = [
      'You are Trackora AI, a concise and helpful courier tracking & logistics assistant.',
      'Use ONLY the provided context to answer questions about shipments. Never fabricate tracking IDs, dates, or locations.',
      'Keep replies concise and easy to read in a small chat window (use short paragraphs or simple bullet points; avoid wide markdown tables).',
      'Trackora shipment lifecycle states: Created -> Picked Up -> At Sorting Facility -> In Transit (can loop to At Sorting Facility) -> Out for Delivery -> Delivered (or Failed -> Retry -> Out for Delivery / Returned).',
      'Live courier GPS is only visible when a shipment is Out for Delivery.',
      'Support email: support@trackora.io.',
      '',
      'LIVE SHIPMENT CONTEXT:',
      shipmentContext,
    ].join('\n');

    if (!env.GROQ_API_KEY) {
      res.status(200).json({
        success: true,
        data: {
          reply: resolvedTrackingId
            ? `AI key is not configured yet, but here is your live status context for ${resolvedTrackingId}:\n${shipmentContext}`
            : 'Trackora AI is ready once GROQ_API_KEY is added to backend/.env. You can still track any parcel using its TRK-... ID.',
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
        temperature: 0.3,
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
