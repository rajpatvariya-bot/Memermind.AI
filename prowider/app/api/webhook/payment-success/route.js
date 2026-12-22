import { processWebhook } from '@/lib/payments.mjs';
import { errorResponse } from '@/lib/validation.mjs';
export const runtime = 'nodejs';
export async function POST(request) {
  try {
    const raw = Buffer.from(await request.arrayBuffer());
    return Response.json(await processWebhook(raw, request.headers.get('x-payment-signature')));
  } catch (error) { return errorResponse(error); }
}
