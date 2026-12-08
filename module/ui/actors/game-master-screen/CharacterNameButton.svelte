<script lang="ts">
let { actor }: { actor: Actor } = $props();
</script>

<button
   type="button"
   class="character-name-button"
   onclick={() => (actor as any).sheet?.render({ force: true })}
>{actor.name}</button>
