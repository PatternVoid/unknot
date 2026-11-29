export class Todo {
  done = $state(false);
  text = $state('');
  toggle() {
    this.done = !this.done;
  }
}
