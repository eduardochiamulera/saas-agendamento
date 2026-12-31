// #7 must replace this adapter with verified session and live ADM membership.
export interface RequestContext {
  accountId: string;
  requirePermission(
    accountId: string,
    resource: 'company',
    action: 'read' | 'write',
  ): Promise<boolean>;
}
export async function session(_request: Request): Promise<RequestContext | null> {
  return null;
}
