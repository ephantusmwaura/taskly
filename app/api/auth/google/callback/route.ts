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
  const codeVerifier = cookieStore.get('taskly_google_verifier')?.value;
  const expectedState = cookieStore.get('taskly_google_state')?.value;
  const returnTo = cookieStore.get('taskly_return_to')?.value || '/';

  function cleanupResponse(res: NextResponse) {
    res.cookies.delete('taskly_google_verifier');
    res.cookies.delete('taskly_google_state');
    res.cookies.delete('taskly_google_nonce');
    res.cookies.delete('taskly_return_to');
    return res;
  }

  // Handle OAuth errors or state mismatch
  if (error || !code || !codeVerifier || !state || state !== expectedState) {
    console.error('Google OAuth callback failed:', {
      error,
      hasCode: Boolean(code),
      stateMatch: state === expectedState,
    });
    const redirectUrl = new URL('/', request.url);
    redirectUrl.searchParams.set('auth_error', error || 'google_callback_invalid');
    const res = NextResponse.redirect(redirectUrl);
    return cleanupResponse(res);
  }

  const clientId =
    process.env.GOOGLE_CLIENT_ID ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';

  if (!clientId) {
    const redirectUrl = new URL('/', request.url);
    redirectUrl.searchParams.set('auth_error', 'google_client_id_missing');
    const res = NextResponse.redirect(redirectUrl);
    return cleanupResponse(res);
  }

  try {
    const callbackUrl = `${origin}/api/auth/google/callback`;
    const tokenParams = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      code,
      redirect_uri: callbackUrl,
      code_verifier: codeVerifier,
    });

    if (clientSecret) {
      tokenParams.append('client_secret', clientSecret);
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: tokenParams.toString(),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      console.error('Google token endpoint error:', tokenRes.status, errText);
      const res = NextResponse.redirect(new URL('/?auth_error=google_token_failed', request.url));
      return cleanupResponse(res);
    }

    const tokenData = await tokenRes.json();
    const idToken = tokenData.id_token;

    let claims: Record<string, unknown> = {};
    if (idToken) {
      try {
        const payloadBase64 = idToken.split('.')[1];
        claims = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf8'));
      } catch (err) {
        console.error('Failed to parse Google ID token JWT:', err);
      }
    }

    // Fetch userinfo as backup or for profile fields
    if ((!claims.sub || !claims.email) && tokenData.access_token) {
      const userinfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (userinfoRes.ok) {
        const info = await userinfoRes.json();
        claims = { ...claims, ...info };
      }
    }

    const sub = String(claims.sub || `google-${Date.now()}`);
    const email = typeof claims.email === 'string' ? claims.email : undefined;
    const name =
      typeof claims.name === 'string'
        ? claims.name
        : typeof claims.given_name === 'string'
        ? claims.given_name
        : email
        ? email.split('@')[0]
        : 'Google User';
    const username = email ? email.split('@')[0].toLowerCase() : `google-${sub.slice(-6)}`;
    const picture = typeof claims.picture === 'string' ? claims.picture : undefined;

    const user: AuthUser = {
      id: `google-${sub}`,
      username,
      name,
      email,
      profileImageUrl: picture,
      provider: 'google',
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

    return cleanupResponse(res);
  } catch (err) {
    console.error('Google OAuth callback exception:', err);
    const res = NextResponse.redirect(new URL('/?auth_error=google_exception', request.url));
    return cleanupResponse(res);
  }
}
