import { neon } from '@neondatabase/serverless';
import { digest } from './password.js';
export type RequestContext = {
  accountId: string;
  userId: string;
  requirePermission: (
    accountId: string,
    resource: string,
    action: 'read' | 'write',
  ) => Promise<boolean>;
};
export const cookieName = '__Host-agenda';
export function sessionDigest(req: Request) {
  const value = req.headers
    .get('cookie')
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1);
  return value && /^[\w-]{43}$/.test(value) ? digest(value) : null;
}
export async function session(
  req: Request,
  options: { reportUnavailable?: boolean } = {},
): Promise<RequestContext | null> {
  const key = sessionDigest(req);
  if (!key) return null;
  try {
    if (!process.env['DATABASE_URL']) throw new Error('Banco indisponível');
    const sql = neon(process.env['DATABASE_URL']);
    const rows =
      await sql`SELECT s.account_id,s.user_id,g.system_admin,p.permission FROM auth_sessions s
JOIN users u ON (u.account_id,u.id)=(s.account_id,s.user_id)
LEFT JOIN user_groups m ON (m.account_id,m.user_id)=(u.account_id,u.id)
LEFT JOIN groups g ON (g.account_id,g.id)=(m.account_id,m.group_id)
LEFT JOIN group_permissions p ON (p.account_id,p.group_id)=(g.account_id,g.id)
WHERE s.digest=${key} AND s.expires_at>now() AND u.active`;
    if (!rows.length) return null;
    const accountId = rows[0]['account_id'];
    return {
      accountId,
      userId: rows[0]['user_id'],
      async requirePermission(id, resource, action) {
        return (
          id === accountId &&
          rows.some((row) => row['system_admin'] || row['permission'] === resource + '.' + action)
        );
      },
    };
  } catch (error) {
    if (options.reportUnavailable) throw error;
    return null;
  }
}
