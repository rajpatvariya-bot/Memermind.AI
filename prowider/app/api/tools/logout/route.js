import { cookieName, sameOrigin } from '@/lib/auth.mjs';
import { errorResponse } from '@/lib/validation.mjs';
import { NextResponse } from 'next/server';
export async function POST(request) {
  try {
    sameOrigin(request);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(cookieName, '', { path: '/', maxAge: 0 });
    return response;
  } catch (error) { return errorResponse(error); }
}
