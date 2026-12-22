import { dashboardData } from '@/lib/distribution.mjs';
import { errorResponse } from '@/lib/validation.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request) {
  try { return Response.json(await dashboardData(new URL(request.url).searchParams), { headers: { 'Cache-Control': 'no-store' } }); }
  catch (error) { return errorResponse(error); }
}
