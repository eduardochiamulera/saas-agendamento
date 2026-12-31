import { createHash, timingSafeEqual } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

function digest(user: string, password: string) {
  return createHash('sha256')
    .update(JSON.stringify([user, password]))
    .digest();
}

export async function POST(request: Request): Promise<Response> {
  const reply = (status: number) =>
    Response.json({ ok: status === 200 }, { status, headers: { 'Cache-Control': 'no-store' } });

  if (
    request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json'
  ) {
    return reply(415);
  }

  const body = await request.json().catch(() => null);
  if (typeof body?.user !== 'string' || typeof body?.password !== 'string') return reply(400);

  const { QA_USER, QA_PASSWORD, DATABASE_URL } = process.env;
  if (!QA_USER || !QA_PASSWORD) return reply(503);
  if (!timingSafeEqual(digest(body.user, body.password), digest(QA_USER, QA_PASSWORD))) {
    return reply(401);
  }

  if (!DATABASE_URL) return reply(503);
  try {
    const sql = neon(DATABASE_URL, { fetchOptions: { signal: AbortSignal.timeout(5000) } });
    const [row] = await sql`SELECT environment FROM qa_environment WHERE singleton`;
    return reply(row && row['environment'] === process.env['VERCEL_ENV'] ? 200 : 503);
  } catch {
    return reply(503);
  }
}
