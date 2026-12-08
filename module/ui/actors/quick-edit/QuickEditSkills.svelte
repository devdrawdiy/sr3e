<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { localize } from "../../../services/utilities";
import { SKILL_CATEGORIES, skillsByCategory } from "../../../services/quick-edit/skillList";
import ItemSheetComponent from "../../common-components/ItemSheetComponent.svelte";
import QuickEditSkill from "./QuickEditSkill.svelte";

let { actor: _actor }: { actor: Actor } = $props();
const actor = untrack(() => _actor);

let skills = $state.raw(skillsByCategory(actor));

function onItemChange(item: Item): void {
   if (item.type === "skill" && item.parent?.id === actor.id) skills = skillsByCategory(actor);
}

const hooks = ["createItem", "deleteItem"].map((event) => ({ event, id: Hooks.on(event as never, onItemChange as never) }));
onDestroy(() => hooks.forEach(({ event, id }) => Hooks.off(event as never, id)));
</script>

{#each SKILL_CATEGORIES as category (category)}
   {#if skills[category].length > 0}
      <ItemSheetComponent title={localize(CONFIG.SR3E.SKILL[category])}>
         <div class="stat-grid single-column quick-edit-skills">
            {#each skills[category] as skill (skill.id)}
               <QuickEditSkill {skill} {category} />
            {/each}
         </div>
      </ItemSheetComponent>
   {/if}
{/each}
