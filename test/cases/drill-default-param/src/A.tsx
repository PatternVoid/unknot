import { B } from './B';
export function A({ user }: { user: { name: string } }) {
  return <B user={user} />;
}
