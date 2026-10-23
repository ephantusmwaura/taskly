import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { AuthUser } from './types';

export const SESSION_COOKIE_NAME = 'taskly_session';
export const SESSION_MAX_AGE = 7 * 24 * 60 * 60; // 7 days in seconds

const SECRET =
  process.env.REPLIT_AUTH_SECRET ||
  process.env.REPL_ID ||
  'taskly-secret-key-for-local-development-mode';

export function signSession(user: AuthUser): string {
  const payload = Buffer.from(JSON.stringify(user)).toString('base64url');
  const hmac = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${hmac}`;
}

export function verifySession(rawToken?: string | null): AuthUser | null {
  if (!rawToken || !rawToken.includes('.')) return null;
  const [payload, hmac] = rawToken.split('.');
  if (!payload || !hmac) return null;

  try {
    const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
    if (expected !== hmac) return null;
    const json = Buffer.from(payload, 'base64url').toString('utf8');
    return JSON.parse(json) as AuthUser;
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySession(raw);
}
