import { subscribe } from '@/lib/payments.mjs';
import { subscribeInput, readJson, errorResponse } from '@/lib/validation.mjs';
export const runtime = 'nodejs';
export async function POST(request) {
  try {
    const { providerId } = subscribeInput.parse(await readJson(request));
    return Response.json(await subscribe(providerId), { status: 201 });
  } catch (error) { return errorResponse(error); }
}
