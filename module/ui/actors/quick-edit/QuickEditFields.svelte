<script lang="ts">
import ItemSheetComponent from "../../common-components/ItemSheetComponent.svelte";
import QuickEditNumber from "./QuickEditNumber.svelte";

/** A card of independent numbers, for groups where no edit affects another field. */
let { actor, title, fields }: { actor: Actor; title: string; fields: { path: string; label: string }[] } = $props();
</script>

<ItemSheetComponent {title}>
   <div class="stat-grid single-column">
      {#each fields as { path, label } (path)}
         <QuickEditNumber document={actor} {path} {label} />
      {/each}
   </div>
</ItemSheetComponent>
