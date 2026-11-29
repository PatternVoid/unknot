import { Avatar } from './Avatar';
export function Menu({ user }: { user: { name: string } }) {
  return <Avatar user={user} />;
}
