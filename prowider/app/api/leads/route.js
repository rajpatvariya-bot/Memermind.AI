import { createLead } from '@/lib/distribution.mjs';
import { readJson, errorResponse } from '@/lib/validation.mjs';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(request) {
  try { return Response.json(await createLead(await readJson(request)), { status: 201 }); }
  catch (error) { return errorResponse(error); }
}
