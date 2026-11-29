import { loadUsers, mutateUsers, usersMeta } from '../features/users.server.ts';
type Args = { request: Request };
export const loader = (args: Args) => loadUsers(args);
export const action = (args: Args) => mutateUsers(args);
export const meta = (args: Args) => usersMeta(args);
