import { NextResponse } from 'next/server';
import { cookies, headers } from 'next/headers';
import { getServerSession, signSession, SESSION_COOKIE_NAME, SESSION_MAX_AGE } from '@/lib/server-auth';
import type { AuthUser } from '@/lib/types';

export async function GET() {
  try {
    // 1. Check existing signed session cookie
    const sessionUser = await getServerSession();
    if (sessionUser) {
      return NextResponse.json({ user: sessionUser });
    }

    // 2. Check Replit webview environment headers if running in Replit
    const headerList = await headers();
    const replitUserId = headerList.get('x-replit-user-id');
    const replitUserName = headerList.get('x-replit-user-name');
    const replitUserImg = headerList.get('x-replit-user-profile-image');

    if (replitUserId && replitUserName) {
      const user: AuthUser = {
        id: String(replitUserId),
        username: replitUserName,
        name: replitUserName,
        profileImageUrl: replitUserImg || undefined,
        provider: 'replit',
      };

      const res = NextResponse.json({ user });
      const isSecure = process.env.NODE_ENV === 'production';
      const token = signSession(user);
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        secure: isSecure,
        sameSite: 'lax',
        path: '/',
        maxAge: SESSION_MAX_AGE,
      });

      return res;
    }

    return NextResponse.json({ user: null });
  } catch (error) {
    console.error('Failed to get auth user:', error);
    return NextResponse.json({ user: null });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { user?: AuthUser | null };
    const user = body.user;

    const res = NextResponse.json({ ok: true, user: user || null });
    const isSecure = process.env.NODE_ENV === 'production';

    if (user) {
      const token = signSession(user);
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        secure: isSecure,
        sameSite: 'lax',
        path: '/',
        maxAge: SESSION_MAX_AGE,
      });
    } else {
      res.cookies.delete(SESSION_COOKIE_NAME);
    }

    return res;
  } catch (error) {
    console.error('Failed to set auth user:', error);
    return NextResponse.json({ error: 'Failed to update session' }, { status: 400 });
  }
}
