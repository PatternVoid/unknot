import { list, create, remove } from '../../../lib/server/todos.ts';
type RequestHandler = (e: { url: URL }) => Promise<Response>;
export const GET: RequestHandler = (event) => list(event);
export const POST: RequestHandler = (event) => create(event);
export const DELETE: RequestHandler = (event) => remove(event);
