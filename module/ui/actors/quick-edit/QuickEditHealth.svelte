<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { localize } from "../../../services/utilities";
import { attributeTotalStore } from "../../../services/character-creation/attributeStores";
import { isDead } from "../../../services/health/death";
import { DAMAGE_TRACK_LENGTH, damageUpdates, lifeUpdates } from "../../../services/quick-edit/healthUpdates";
import type { IStoreManager } from "../../../utilities/IStoreManager";
import { StoreManager } from "../../../utilities/StoreManager.svelte";
import ItemSheetComponent from "../../common-components/ItemSheetComponent.svelte";
import LabeledBoolean from "../../items/LabeledBoolean.svelte";
import QuickEditNumber from "./QuickEditNumber.svelte";

let { actor: _actor }: { actor: Actor } = $props();
const actor = untrack(() => _actor);

const DAMAGE_TRACKS = [
   { key: "stun", max: DAMAGE_TRACK_LENGTH },
   { key: "physical", max: DAMAGE_TRACK_LENGTH },
   { key: "overflow", max: undefined },
] as const;

const storeManager: IStoreManager = StoreManager.Instance as IStoreManager;
storeManager.Subscribe(actor);
onDestroy(() => storeManager.Unsubscribe(actor));

const overflow = storeManager.GetROStore<number>(actor, "health.overflow.value");
const augmentedBody = attributeTotalStore(actor, "body");
const miraculousSurvival = storeManager.GetFlagStore<boolean>(actor, "miraculousSurvival", false);
const alive = $derived(!isDead($overflow, $augmentedBody));
const labels = CONFIG.SR3E.HEALTH;

function setAlive(nextAlive: boolean): void {
   void (actor as any).update(lifeUpdates(actor, nextAlive), { render: false });
}
</script>

<ItemSheetComponent title={localize(labels.health)}>
   <div class="stat-grid two-column">
      <LabeledBoolean key="isAlive" label={localize(labels.isAlive)} value={alive} onUpdate={setAlive} />
      {#each DAMAGE_TRACKS as { key, max } (key)}
         <QuickEditNumber
            document={actor}
            path={`health.${key}.value`}
            label={localize(labels[key])}
            {max}
            updatesFor={(value) => damageUpdates(actor, { [key]: value })}
         />
      {/each}
   </div>
   <div class="stat-grid single-column">
      <LabeledBoolean
         key="miraculousSurvival"
         label={localize(labels.miraculousSurvival)}
         value={$miraculousSurvival}
         onUpdate={(used) => miraculousSurvival.set(used)}
      />
   </div>
</ItemSheetComponent>
