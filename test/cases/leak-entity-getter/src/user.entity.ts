@Entity()
export class User {
  @Column() firstName = '';
  @Column() lastName = '';
  get fullName() {
    return `${this.firstName} ${this.lastName}`;
  }
}
