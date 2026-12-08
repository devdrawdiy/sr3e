<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { localize } from "../../../services/utilities";
import { BUYABLE_ATTRIBUTES } from "../../../services/character-creation/attributeRules";
import { attributeUpdates } from "../../../services/quick-edit/attributeUpdates";
import type { IStoreManager } from "../../../utilities/IStoreManager";
import { StoreManager } from "../../../utilities/StoreManager.svelte";
import ItemSheetComponent from "../../common-components/ItemSheetComponent.svelte";
import LabeledBoolean from "../../items/LabeledBoolean.svelte";
import QuickEditNumber from "./QuickEditNumber.svelte";

let { actor: _actor }: { actor: Actor } = $props();
const actor = untrack(() => _actor);

// Reaction is absent on purpose: it is derived from Intelligence and Quickness.
const INTEGER_ATTRIBUTES = [...BUYABLE_ATTRIBUTES, "initiative", "magic"] as const;

const storeManager: IStoreManager = StoreManager.Instance as IStoreManager;
storeManager.Subscribe(actor);
onDestroy(() => storeManager.Unsubscribe(actor));

const isBurnedOut = storeManager.GetROStore<boolean>(actor, "attributes.isBurnedOut");
const labels = CONFIG.SR3E.ATTRIBUTES;

function setBurnedOut(burnedOut: boolean): void {
   void (actor as any).update({ "system.attributes.isBurnedOut": burnedOut }, { render: false });
}
</script>

<ItemSheetComponent title={localize(labels.attributes)}>
   <div class="stat-grid single-column">
      {#each INTEGER_ATTRIBUTES as key (key)}
         <QuickEditNumber
            document={actor}
            path={`attributes.${key}.value`}
            label={localize(labels[key])}
            updatesFor={(value) => attributeUpdates(actor, key, value)}
         />
      {/each}
      <QuickEditNumber document={actor} path="attributes.essence.value" label={localize(labels.essence)} step="0.1" integer={false} />
      <LabeledBoolean key="isBurnedOut" label={localize(labels.isBurnedOut)} value={$isBurnedOut} onUpdate={setBurnedOut} />
   </div>
</ItemSheetComponent>
