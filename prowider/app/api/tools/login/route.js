import { cookieName, issueToken, sameOrigin } from '@/lib/auth.mjs';
import { equalSecret } from '@/lib/payments.mjs';
import { readJson, HttpError, errorResponse } from '@/lib/validation.mjs';
import { NextResponse } from 'next/server';
export const runtime = 'nodejs';
export async function POST(request) {
  try {
    sameOrigin(request);
    const body = await readJson(request);
    if (typeof body?.passcode !== 'string' || !process.env.TEST_PASSCODE || !equalSecret(process.env.TEST_PASSCODE, body.passcode))
      throw new HttpError(401, 'Incorrect passcode');
    const response = NextResponse.json({ ok: true });
    response.cookies.set(cookieName, issueToken(), { httpOnly: true, sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 28800 });
    return response;
  } catch (error) { return errorResponse(error); }
}
