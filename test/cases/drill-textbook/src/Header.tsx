import { Menu } from './Menu';
export function Header({ user }: { user: { name: string } }) {
  return <Menu user={user} />;
}
