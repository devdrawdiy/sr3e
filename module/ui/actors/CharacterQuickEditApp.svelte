<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { FLAGS } from "../../constants/flags";
import { localize } from "../../services/utilities";
import type { IStoreManager } from "../../utilities/IStoreManager";
import { StoreManager } from "../../utilities/StoreManager.svelte";
import ItemSheetWrapper from "../common-components/ItemSheetWrapper.svelte";
import QuickEditAttributes from "./quick-edit/QuickEditAttributes.svelte";
import QuickEditFields from "./quick-edit/QuickEditFields.svelte";
import QuickEditHealth from "./quick-edit/QuickEditHealth.svelte";
import QuickEditSkills from "./quick-edit/QuickEditSkills.svelte";

let { actor: _actor }: { actor: Actor } = $props();
const actor = untrack(() => _actor);

const storeManager: IStoreManager = StoreManager.Instance as IStoreManager;
storeManager.Subscribe(actor);
onDestroy(() => storeManager.Unsubscribe(actor));

const isCharacterCreation = storeManager.GetFlagStore<boolean>(actor, FLAGS.ACTOR.IS_CHARACTER_CREATION, false);
const { DICE_POOLS, KARMA, PROFILE, CREATION, GMSCREEN } = CONFIG.SR3E;

const karma = [
   { path: "karma.goodKarma", label: localize(KARMA.goodKarma) },
   { path: "karma.lifetimeKarma", label: localize(KARMA.lifetimeKarma) },
   { path: "karma.karmaPool.value", label: localize(KARMA.karmaPool) },
   { path: "karma.karmaPoolCeiling", label: localize(KARMA.karmaPoolCeiling) },
];
const spentDice = (["combat", "astral", "hacking", "control", "spell"] as const).map((key) => ({
   path: `dicePools.${key}.spent`,
   label: localize(DICE_POOLS[key]),
}));
const profile = (["age", "height", "weight"] as const).map((key) => ({ path: `profile.${key}`, label: localize(PROFILE[key]) }));
const creationPoints = (["attributePoints", "activePoints", "knowledgePoints", "languagePoints"] as const).map((key) => ({
   path: `creation.${key}`,
   label: localize(CREATION[key]),
}));
</script>

<ItemSheetWrapper csslayout="triple-flow">
   <QuickEditAttributes {actor} />
   <QuickEditHealth {actor} />
   <QuickEditFields {actor} title={localize(KARMA.karma)} fields={karma} />
   <QuickEditFields {actor} title={localize(GMSCREEN.spentpooldice)} fields={spentDice} />
   <QuickEditFields {actor} title={localize(GMSCREEN.profile)} fields={profile} />
   {#if $isCharacterCreation}
      <QuickEditFields {actor} title={localize(GMSCREEN.creationpoints)} fields={creationPoints} />
   {/if}
   <QuickEditSkills {actor} />
</ItemSheetWrapper>
