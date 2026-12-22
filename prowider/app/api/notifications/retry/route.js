import { retryNotifications } from '@/lib/notifications.mjs';
import { equalSecret } from '@/lib/payments.mjs';
import { HttpError, errorResponse } from '@/lib/validation.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export async function GET(request) {
  try {
    if (!process.env.CRON_SECRET || !equalSecret('Bearer ' + process.env.CRON_SECRET, request.headers.get('authorization')))
      throw new HttpError(401, 'Unauthorized');
    if (!process.env.NOTIFICATION_URL) throw new HttpError(503, 'Notification receiver is not configured');
    return Response.json(await retryNotifications());
  } catch (error) { return errorResponse(error); }
}
