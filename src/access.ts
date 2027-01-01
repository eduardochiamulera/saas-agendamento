export const permissions = [
  'clients.read',
  'clients.write',
  'services.read',
  'services.write',
  'agenda.read',
  'agenda.write',
];
export type Group = { id: string; name: string; admin: boolean; permissions: string[] };
export type User = { id: string; email: string; active: boolean; groups: string[] };
