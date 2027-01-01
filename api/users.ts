import { handle } from '../server/access.js';
export function GET(req: Request) {
  return handle(req, 'users');
}
export function POST(req: Request) {
  return handle(req, 'users');
}
