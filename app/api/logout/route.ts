import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/server-auth';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const returnTo = searchParams.get('returnTo') || '/';
  const acceptHeader = request.headers.get('accept') || '';

  // If requested via fetch / JSON
  if (acceptHeader.includes('application/json') || searchParams.get('format') === 'json') {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  const replId = process.env.REPL_ID;

  // If running on Replit, optionally invoke Replit's OIDC end session endpoint
  let redirectUrl = new URL(returnTo, origin).href;
  if (replId) {
    redirectUrl = `https://replit.com/oidc/session/end?client_id=${encodeURIComponent(
      replId,
    )}&post_logout_redirect_uri=${encodeURIComponent(new URL(returnTo, origin).href)}`;
  }

  const res = NextResponse.redirect(redirectUrl);
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
