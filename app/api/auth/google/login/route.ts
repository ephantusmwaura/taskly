import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const returnTo = searchParams.get('returnTo') || '/';

  const clientId =
    process.env.GOOGLE_CLIENT_ID ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  if (!clientId) {
    // If Google OAuth client ID is not configured, redirect back with trigger for interactive sign-in
    const fallbackUrl = new URL('/', request.url);
    fallbackUrl.searchParams.set('auth_modal', 'google');
    fallbackUrl.searchParams.set('returnTo', returnTo);
    return NextResponse.redirect(fallbackUrl);
  }

  const callbackUrl = `${origin}/api/auth/google/callback`;
  const state = crypto.randomBytes(16).toString('hex');
  const nonce = crypto.randomBytes(16).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', callbackUrl);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('nonce', nonce);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('prompt', 'select_account');
  authUrl.searchParams.set('access_type', 'online');

  const res = NextResponse.redirect(authUrl.toString());

  const isSecure = process.env.NODE_ENV === 'production';
  const cookieOptions = {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 10 * 60, // 10 minutes
  };

  res.cookies.set('taskly_google_verifier', codeVerifier, cookieOptions);
  res.cookies.set('taskly_google_state', state, cookieOptions);
  res.cookies.set('taskly_google_nonce', nonce, cookieOptions);
  res.cookies.set('taskly_return_to', returnTo, cookieOptions);

  return res;
}
