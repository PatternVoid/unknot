export function Avatar({ user }: { user: { name: string } }) {
  return <b>{user.name}</b>;
}
