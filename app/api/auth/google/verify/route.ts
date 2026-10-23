import { NextResponse } from 'next/server';
import { signSession, SESSION_COOKIE_NAME, SESSION_MAX_AGE } from '@/lib/server-auth';
import type { AuthUser } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const { credential } = (await request.json()) as { credential?: string };

    if (!credential || typeof credential !== 'string' || !credential.includes('.')) {
      return NextResponse.json({ error: 'Missing or invalid Google credential token' }, { status: 400 });
    }

    const [, payloadBase64] = credential.split('.');
    const claims = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8')) as Record<string, unknown>;

    const clientId =
      process.env.GOOGLE_CLIENT_ID ||
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

    // Verify audience if client ID is set
    if (clientId && claims.aud && claims.aud !== clientId) {
      return NextResponse.json({ error: 'Token audience does not match configured Google Client ID' }, { status: 401 });
    }

    // Verify expiration
    if (typeof claims.exp === 'number' && claims.exp * 1000 < Date.now()) {
      return NextResponse.json({ error: 'Google credential token has expired' }, { status: 401 });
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

    const token = signSession(user);
    const res = NextResponse.json({ ok: true, user });

    const isSecure = process.env.NODE_ENV === 'production';
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    });

    return res;
  } catch (error) {
    console.error('Failed to verify Google credential:', error);
    return NextResponse.json({ error: 'Failed to authenticate with Google credential' }, { status: 500 });
  }
}
