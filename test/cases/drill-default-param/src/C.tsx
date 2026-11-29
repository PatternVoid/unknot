import { D } from './D';
export function C({ user }: { user: { name: string } }) {
  return <D user={user} />;
}
