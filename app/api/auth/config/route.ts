import { NextResponse } from 'next/server';

export async function GET() {
  const googleClientId =
    process.env.GOOGLE_CLIENT_ID ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    null;

  const replId = process.env.REPL_ID || null;

  return NextResponse.json({
    googleConfigured: Boolean(googleClientId),
    googleClientId,
    replitConfigured: Boolean(replId),
    isReplitEnv: Boolean(replId || process.env.REPL_SLUG || process.env.REPLIT_ENVIRONMENT),
  });
}
