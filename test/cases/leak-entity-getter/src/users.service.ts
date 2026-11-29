import { User } from './user.entity.ts';
export async function rename(repo: { save(u: User): Promise<User> }, user: User, first: string) {
  user.firstName = first;
  return repo.save(user);
}
