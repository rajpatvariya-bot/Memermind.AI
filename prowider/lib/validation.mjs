import { z } from 'zod';

export const leadInput = z.object({
  name: z.string().trim().min(2).max(100),
  mobile: z.string().trim().transform(value => value.replace(/[\s().-]/g, ''))
    .refine(value => /^\+?[0-9]{10,15}$/.test(value), 'Enter a valid mobile number')
    // Treat an international prefix consistently.
    .transform(value => value.replace(/^\+/, '')),
  city: z.string().trim().min(2).max(100),
  serviceType: z.coerce.number().pipe(z.union([z.literal(1), z.literal(2), z.literal(3)])),
  description: z.string().trim().min(5).max(2000)
});
export const subscribeInput = z.object({ providerId: z.string().regex(/^[a-f0-9]{24}$/i) });
export const eventInput = z.object({
  eventId: z.string().trim().min(1).max(200),
  reference: z.string().regex(/^[a-f0-9]{24}$/i),
  providerId: z.string().regex(/^[a-f0-9]{24}$/i),
  amount: z.number().int().positive()
});
export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function errorResponse(error) {
  if (error instanceof z.ZodError) return Response.json({ error: error.issues[0]?.message || 'Invalid input' }, { status: 400 });
  if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status });
  console.error('Prowider request failed', error);
  return Response.json({ error: 'The request could not be completed. Please try again.' }, { status: 503 });
}
export async function readJson(request) {
  try { return await request.json(); }
  catch { throw new HttpError(400, 'Invalid JSON body'); }
}
