import { randomInt, randomUUID } from 'node:crypto';
import { authorizeTools, sameOrigin } from '@/lib/auth.mjs';
import { createLead } from '@/lib/distribution.mjs';
import { subscribe, processWebhook, signBody } from '@/lib/payments.mjs';
import { readJson, errorResponse, HttpError, subscribeInput } from '@/lib/validation.mjs';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(request) {
  try {
    sameOrigin(request);
    authorizeTools(request);
    const body = await readJson(request);
    if (body.action === 'batch') {
      const results = await Promise.all(Array.from({ length: 20 }, async (_, i) => {
        try {
          return await createLead({ name: 'Test customer ' + (i + 1), mobile: '9' + randomInt(1000000000, 9999999999),
            city: 'Test city', serviceType: i % 3 + 1, description: 'Generated test service request' });
        } catch (error) { return { error: error.message }; }
      }));
      return Response.json({ results });
    }
    if (body.action === 'bad-signature') {
      try { await processWebhook(Buffer.from('{}'), 'invalid'); }
      catch (error) { if (error.status === 401) return Response.json({ webhookStatus: 401, message: error.message }); throw error; }
    }
    if (body.action === 'success') {
      const { providerId } = subscribeInput.parse(body);
      const payment = await subscribe(providerId);
      const event = { ...payment, eventId: randomUUID() };
      const raw = Buffer.from(JSON.stringify(event));
      const result = await processWebhook(raw, signBody(raw));
      return Response.json({ event, result });
    }
    if (body.action === 'replay') {
      const raw = Buffer.from(JSON.stringify(body.event));
      return Response.json({ result: await processWebhook(raw, signBody(raw)) });
    }
    throw new HttpError(400, 'Unknown action');
  } catch (error) { return errorResponse(error); }
}
