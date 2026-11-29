<script lang="ts">
  import { Todo } from './todo.svelte.ts';
  let { todo }: { todo: Todo } = $props();
  function rename(e: Event) {
    todo.text = (e.target as HTMLInputElement).value;
  }
</script>
<input value={todo.text} oninput={rename} />
