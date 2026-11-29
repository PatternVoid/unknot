import { Header } from './Header';
export function Layout({ user }: { user: { name: string } }) {
  return <Header user={user} />;
}
