import { handle } from '../server/access.js';
export function GET(req: Request) {
  return handle(req, 'groups');
}
export function POST(req: Request) {
  return handle(req, 'groups');
}
