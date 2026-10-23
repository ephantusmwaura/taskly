import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const provider = searchParams.get('provider');
  const returnTo = searchParams.get('returnTo') || '/';

  // If explicitly requested Google provider via /api/login?provider=google
  if (provider === 'google') {
    const googleLoginUrl = new URL('/api/auth/google/login', request.url);
    googleLoginUrl.searchParams.set('returnTo', returnTo);
    return NextResponse.redirect(googleLoginUrl);
  }

  const replId = process.env.REPL_ID;

  if (replId) {
    const callbackUrl = `${origin}/api/callback`;
    const state = crypto.randomBytes(16).toString('hex');
    const nonce = crypto.randomBytes(16).toString('hex');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');

    const authUrl = `https://replit.com/oidc/auth?client_id=${encodeURIComponent(
      replId,
    )}&response_type=code&scope=openid+email+profile+offline_access&redirect_uri=${encodeURIComponent(
      callbackUrl,
    )}&code_challenge=${codeChallenge}&code_challenge_method=S256&prompt=login+consent&state=${state}&nonce=${nonce}`;

    const res = NextResponse.redirect(authUrl);

    const isSecure = process.env.NODE_ENV === 'production';
    const cookieOptions = {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax' as const,
      path: '/',
      maxAge: 10 * 60, // 10 minutes
    };

    res.cookies.set('taskly_oidc_verifier', codeVerifier, cookieOptions);
    res.cookies.set('taskly_oidc_state', state, cookieOptions);
    res.cookies.set('taskly_oidc_nonce', nonce, cookieOptions);
    res.cookies.set('taskly_return_to', returnTo, cookieOptions);

    return res;
  }

  // When running without REPL_ID, redirect back to home with auth_modal=replit trigger
  const localRedirect = new URL('/', request.url);
  localRedirect.searchParams.set('auth_modal', 'replit');
  localRedirect.searchParams.set('returnTo', returnTo);
  return NextResponse.redirect(localRedirect);
}
