import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { signSession, SESSION_COOKIE_NAME, SESSION_MAX_AGE } from '@/lib/server-auth';
import type { AuthUser } from '@/lib/types';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  const cookieStore = await cookies();
  const codeVerifier = cookieStore.get('taskly_oidc_verifier')?.value;
  const expectedState = cookieStore.get('taskly_oidc_state')?.value;
  const returnTo = cookieStore.get('taskly_return_to')?.value || '/';

  // If there's an OAuth error or state mismatch
  if (error || !code || !codeVerifier || !state || state !== expectedState) {
    console.error('OIDC callback failed:', { error, hasCode: Boolean(code), stateMatch: state === expectedState });
    const redirectUrl = new URL('/', request.url);
    redirectUrl.searchParams.set('auth_error', error || 'invalid_callback');
    const res = NextResponse.redirect(redirectUrl);
    res.cookies.delete('taskly_oidc_verifier');
    res.cookies.delete('taskly_oidc_state');
    res.cookies.delete('taskly_oidc_nonce');
    res.cookies.delete('taskly_return_to');
    return res;
  }

  const replId = process.env.REPL_ID;
  if (!replId) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  try {
    const callbackUrl = `${origin}/api/callback`;
    const tokenParams = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: replId,
      code,
      redirect_uri: callbackUrl,
      code_verifier: codeVerifier,
    });

    const tokenRes = await fetch('https://replit.com/oidc/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: tokenParams.toString(),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      console.error('Token endpoint failed:', tokenRes.status, errText);
      return NextResponse.redirect(new URL('/?auth_error=token_failed', request.url));
    }

    const tokenData = await tokenRes.json();
    const idToken = tokenData.id_token;

    let claims: Record<string, unknown> = {};
    if (idToken) {
      try {
        const payloadBase64 = idToken.split('.')[1];
        claims = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf8'));
      } catch (err) {
        console.error('Failed to parse ID token JWT:', err);
      }
    }

    // Fallback: fetch userinfo if claims are missing sub
    if (!claims.sub && tokenData.access_token) {
      const userinfoRes = await fetch('https://replit.com/oidc/me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (userinfoRes.ok) {
        claims = await userinfoRes.json();
      }
    }

    const username =
      (typeof claims.username === 'string' && claims.username) ||
      (typeof claims.email === 'string' && claims.email.split('@')[0]) ||
      'replit-user';

    const firstName = typeof claims.first_name === 'string' ? claims.first_name : '';
    const lastName = typeof claims.last_name === 'string' ? claims.last_name : '';
    const fullName = `${firstName} ${lastName}`.trim() || username;

    const user: AuthUser = {
      id: String(claims.sub || claims.id || `replit-${username}`),
      username,
      name: fullName,
      email: typeof claims.email === 'string' ? claims.email : undefined,
      profileImageUrl:
        typeof claims.profile_image_url === 'string'
          ? claims.profile_image_url
          : typeof claims.picture === 'string'
          ? claims.picture
          : undefined,
      provider: 'replit',
    };

    const sessionToken = signSession(user);
    const safeReturn = returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';
    const res = NextResponse.redirect(new URL(safeReturn, request.url));

    const isSecure = process.env.NODE_ENV === 'production';
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    });

    // Cleanup OIDC handshake cookies
    res.cookies.delete('taskly_oidc_verifier');
    res.cookies.delete('taskly_oidc_state');
    res.cookies.delete('taskly_oidc_nonce');
    res.cookies.delete('taskly_return_to');

    return res;
  } catch (error) {
    console.error('Callback processing error:', error);
    return NextResponse.redirect(new URL('/?auth_error=callback_exception', request.url));
  }
}
