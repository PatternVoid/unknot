import { C } from './C';
export function B({ user, label = user.name }: { user: { name: string }; label?: string }) {
  return <section title={label}><C user={user} /></section>;
}
