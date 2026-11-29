import { UsersRepository } from './users.repository.ts';
@Injectable()
export class UsersService {
  constructor(private readonly repo: UsersRepository) {}
  findAll() {
    return this.repo.findAll();
  }
  count() {
    return this.repo.count();
  }
  clear() {
    return this.repo.clear();
  }
  findOne(id: string) {
    return this.repo.findOne(id);
  }
}
