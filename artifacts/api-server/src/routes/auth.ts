import { GetCurrentAuthUserResponse, type AuthUser } from '@workspace/api-zod';
import { db, usersTable } from '@workspace/db';
import { eq } from 'drizzle-orm';
import { Router, type IRouter, type Request, type Response } from 'express';
import * as oidc from 'openid-client';
import {
  clearSession,
  createSession,
  getOidcConfig,
  getSessionId,
  ISSUER_URL,
  SESSION_COOKIE,
  SESSION_TTL,
  type SessionData,
} from '../lib/auth';

const router: IRouter = Router();
const OIDC_COOKIE_TTL = 10 * 60 * 1000;

function forwardedHeader(value: string | string[] | undefined, fallback: string): string {
  const first = Array.isArray(value) ? value[0] : value;
  return first?.split(',')[0]?.trim() || fallback;
}

function getOrigin(req: Request): string {
  const proto = forwardedHeader(req.headers['x-forwarded-proto'], 'https');
  const host = forwardedHeader(req.headers['x-forwarded-host'] ?? req.headers.host, 'localhost');
  return `${proto}://${host}`;
}

function setSecureCookie(res: Response, name: string, value: string, maxAge: number): void {
  res.cookie(name, value, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge });
}

function safeReturnTo(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')
    ? value
    : '/';
}

async function upsertUser(claims: Record<string, unknown>) {
  const userData = {
    id: String(claims.sub),
    email: typeof claims.email === 'string' ? claims.email : null,
    firstName: typeof claims.first_name === 'string' ? claims.first_name : null,
    lastName: typeof claims.last_name === 'string' ? claims.last_name : null,
    profileImageUrl: typeof (claims.profile_image_url ?? claims.picture) === 'string'
      ? String(claims.profile_image_url ?? claims.picture)
      : null,
  };
  const [user] = await db.insert(usersTable)
    .values(userData)
    .onConflictDoUpdate({ target: usersTable.id, set: { ...userData, updatedAt: new Date() } })
    .returning();
  return user;
}

router.get('/auth/user', (req: Request, res: Response) => {
  res.json(GetCurrentAuthUserResponse.parse({ user: req.isAuthenticated() ? req.user : null }));
});

router.get('/login', async (req: Request, res: Response): Promise<void> => {
  const config = await getOidcConfig();
  const callbackUrl = `${getOrigin(req)}/api/callback`;
  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  const codeVerifier = oidc.randomPKCECodeVerifier();
  const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);
  const authorizationUrl = oidc.buildAuthorizationUrl(config, {
    redirect_uri: callbackUrl,
    scope: 'openid email profile offline_access',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'login consent',
    state,
    nonce,
  });
  setSecureCookie(res, 'code_verifier', codeVerifier, OIDC_COOKIE_TTL);
  setSecureCookie(res, 'nonce', nonce, OIDC_COOKIE_TTL);
  setSecureCookie(res, 'state', state, OIDC_COOKIE_TTL);
  setSecureCookie(res, 'return_to', safeReturnTo(req.query.returnTo), OIDC_COOKIE_TTL);
  res.redirect(authorizationUrl.href);
});

router.get('/callback', async (req: Request, res: Response): Promise<void> => {
  const config = await getOidcConfig();
  const callbackUrl = `${getOrigin(req)}/api/callback`;
  const codeVerifier = req.cookies?.code_verifier;
  const nonce = req.cookies?.nonce;
  const expectedState = req.cookies?.state;
  if (!codeVerifier || !expectedState) {
    res.redirect('/api/login');
    return;
  }

  const currentUrl = new URL(`${callbackUrl}?${new URL(req.url, `http://${req.headers.host}`).searchParams}`);
  let tokens: oidc.TokenEndpointResponse & oidc.TokenEndpointResponseHelpers;
  try {
    tokens = await oidc.authorizationCodeGrant(config, currentUrl, {
      pkceCodeVerifier: codeVerifier,
      expectedNonce: nonce,
      expectedState,
      idTokenExpected: true,
    });
  } catch (error) {
    req.log.warn({ errorName: error instanceof Error ? error.name : 'Error' }, 'OIDC callback validation failed');
    res.redirect('/api/login');
    return;
  }

  const returnTo = safeReturnTo(req.cookies?.return_to);
  for (const name of ['code_verifier', 'nonce', 'state', 'return_to']) res.clearCookie(name, { path: '/' });
  const claims = tokens.claims();
  if (!claims?.sub) {
    res.redirect('/api/login');
    return;
  }

  const user = await upsertUser(claims as unknown as Record<string, unknown>);
  const now = Math.floor(Date.now() / 1000);
  const userData: AuthUser = {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    profileImageUrl: user.profileImageUrl,
  };
  const session: SessionData = {
    user: userData,
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: tokens.expiresIn() ? now + tokens.expiresIn()! : claims.exp,
  };
  const sid = await createSession(session);
  setSecureCookie(res, SESSION_COOKIE, sid, SESSION_TTL);
  res.redirect(returnTo);
});

router.get('/logout', async (req: Request, res: Response): Promise<void> => {
  const config = await getOidcConfig();
  const origin = getOrigin(req);
  const returnTo = safeReturnTo(req.query.returnTo);
  const sid = getSessionId(req);
  await clearSession(res, sid);
  const endSessionUrl = oidc.buildEndSessionUrl(config, {
    client_id: process.env.REPL_ID!,
    post_logout_redirect_uri: new URL(returnTo, `${origin}/`).href,
  });
  res.redirect(endSessionUrl.href);
});

export default router;
