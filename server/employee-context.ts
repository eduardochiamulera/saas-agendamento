// #7 substitui apenas este adaptador. Nenhuma identidade de teste no servidor.
export interface RequestContext {
  accountId: string;
  requirePermission(
    accountId: string,
    resource: 'employees',
    action: 'read' | 'write',
  ): Promise<boolean>;
}
export async function employeeContext(_request: Request): Promise<RequestContext | null> {
  return null;
}
