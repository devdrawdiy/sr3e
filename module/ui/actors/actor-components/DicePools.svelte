<script lang="ts">
import { attributeTotalStore } from "../../../services/character-creation/attributeStores";
import { attributePools } from "../../../services/attributes/derivedStats";
import { onDestroy, untrack } from "svelte";
import { localize } from "../../../services/utilities";
import type { IStoreManager } from "../../../utilities/IStoreManager";
import { StoreManager } from "../../../utilities/StoreManager.svelte";
import type SR3EActor from "../../../documents/SR3EActor";
import StatCard from "./StatCard.svelte";
import { buildDicePoolSetup } from "../../../services/combat/procedures/simpleSetups";
import { executeProcedure } from "../../../services/combat/orchestration/executeProcedure";
import { getComposerState, openComposer } from "../../../services/combat/procedures/composerService.svelte";
import Foldout from "./Foldout.svelte";
import { canAstrallyProject, isMagicianMagic } from "../../../services/magic/awakenActor";
import { showAllDicePoolsStore } from "../../../services/settings/dicePoolVisibilitySettings";

type GarageEntry = { uuid: string; seated: boolean; vcrId: string; jackedIn: boolean };

const p = $props<{ actor: SR3EActor }>();
const actor = untrack(() => p.actor);
const storeManager: IStoreManager = StoreManager.Instance as IStoreManager;

const composerState = getComposerState((actor as any).id);

const localization = $derived(CONFIG.SR3E.DICE_POOLS);

storeManager.Subscribe(actor);

const intelligence = attributeTotalStore(actor as never, "intelligence");
const willpower = attributeTotalStore(actor as never, "willpower");
const charisma = attributeTotalStore(actor as never, "charisma");
const quickness = attributeTotalStore(actor as never, "quickness");
const reaction = storeManager.GetSimpleStatROStore(actor, "attributes.reaction");
const magic = storeManager.GetSimpleStatROStore(actor, "attributes.magic");

const combatValueMod = storeManager.GetSimpleStatROStore(actor, "dicePools.combat");
const combatSpent = storeManager.GetRWStore<number>(actor, "dicePools.combat.spent");
const combatValue = storeManager.GetRWStore<number>(actor, "dicePools.combat.value");

const controlValueMod = storeManager.GetSimpleStatROStore(actor, "dicePools.control");
const controlSpent = storeManager.GetRWStore<number>(actor, "dicePools.control.spent");
const controlValue = storeManager.GetRWStore<number>(actor, "dicePools.control.value");

const astralValueMod = storeManager.GetSimpleStatROStore(actor, "dicePools.astral");
const astralSpent = storeManager.GetRWStore<number>(actor, "dicePools.astral.spent");
const astralValue = storeManager.GetRWStore<number>(actor, "dicePools.astral.value");

const spellValueMod = storeManager.GetSimpleStatROStore(actor, "dicePools.spell");
const spellSpent = storeManager.GetRWStore<number>(actor, "dicePools.spell.spent");
const spellValue = storeManager.GetRWStore<number>(actor, "dicePools.spell.value");
const isBurnedOut = storeManager.GetRWStore<boolean>(actor, "attributes.isBurnedOut");

const hackingValueMod = storeManager.GetSimpleStatROStore(actor, "dicePools.hacking");
const hackingSpent = storeManager.GetRWStore<number>(actor, "dicePools.hacking.spent");
const hackingValue = storeManager.GetRWStore<number>(actor, "dicePools.hacking.value");

const combatAvail = $derived(Math.max(0, $combatValueMod - $combatSpent));
const controlAvail = $derived(Math.max(0, $controlValueMod - $controlSpent));
const astralAvail = $derived(Math.max(0, $astralValueMod - $astralSpent));
const spellAvail = $derived(Math.max(0, $spellValueMod - $spellSpent));
const hackingAvail = $derived(Math.max(0, $hackingValueMod - $hackingSpent));
const alwaysShowMainPools = $derived($showAllDicePoolsStore);

let hasRiggerInterface = $state(false);
let hasHackerInterface = $state(false);
let magicItem = $state<Item | null>(null);
let focusPools = $state<{ id: string; name: string; available: number }[]>([]);

const isShoppingState = storeManager.GetFlagStore<boolean>(actor, "isShoppingState", false);
const attributePreview = storeManager.GetShallowStore<any>(actor, "shoppingAttributePreview", { active: false, values: {} });

const isAwakened = $derived(
    $magic > 0 &&
    magicItem !== null &&
    !$isBurnedOut,
);
const hasSpellPool = $derived(isAwakened && isMagicianMagic(magicItem));
const hasAstralPool = $derived(isAwakened && canAstrallyProject(magicItem));

onDestroy(() => {
    Hooks.off("createItem", createHookId);
    Hooks.off("updateItem", updateHookId);
    Hooks.off("deleteItem", deleteHookId);
    storeManager.Unsubscribe(actor);
});

function isUsableFocus(item: any): boolean {
    return item?.type === "focus" &&
        Boolean(item.system?.bonded) &&
        Boolean(item.system?.active) &&
        Boolean(item.getFlag?.("sr3e", "isEquipped"));
}

function rebuildFocusPools() {
    const items = [...((actor as any).items ?? [])];
    magicItem = items.find((item: Item) => item.type === "magic") ?? null;
    focusPools = items
        .filter(isUsableFocus)
        .map((item: any) => {
            const force = Number(item.system?.force ?? 0);
            const spent = Number(item.system?.dice?.spent ?? 0);
            return {
                id: item.id as string,
                name: item.name as string,
                available: Math.max(0, force - spent),
            };
        });
}

rebuildFocusPools();

function rebuildHackerInterface() {
    const items = [...((actor as any).items ?? [])];
    const jackedDeck = items.find((item: any) => item.type === "cyberdeck" && item.system?.jackedIn) ?? null;
    hasHackerInterface = !!jackedDeck;
    hackingValue.set(jackedDeck ? Number(jackedDeck.system?.derived?.hackingPool ?? 0) : 0);
}

rebuildHackerInterface();

const onItemChange = (item: any) => {
    if (item.parent?.id !== (actor as any).id && item.actor?.id !== (actor as any).id) return;
    rebuildFocusPools();
    rebuildHackerInterface();
};

const createHookId = Hooks.on("createItem", onItemChange);
const updateHookId = Hooks.on("updateItem", onItemChange);
const deleteHookId = Hooks.on("deleteItem", onItemChange);

function selectPool(key: string, available: number): void {
    if (composerState.selectedPoolKey === key) {
        composerState.selectedPoolKey = null;
        composerState.poolAvailable = 0;
    } else {
        const cap = composerState.poolAvailableOverrides?.[key];
        composerState.selectedPoolKey = key;
        composerState.poolAvailable = cap != null ? Math.min(available, cap) : available;
    }
}

function selectFocus(key: string, available: number): void {
    if (composerState.selectedFocusKey === key) {
        composerState.selectedFocusKey = null;
        composerState.focusAvailable = 0;
    } else {
        composerState.selectedFocusKey = key;
        composerState.focusAvailable = available;
    }
}

function onPoolCardClick(e: MouseEvent, poolKey: string, title: string, available: number): void {
    if (composerState?.isOpen) {
        selectPool(poolKey, available);
        return;
    }
    const setup = buildDicePoolSetup(actor, poolKey, title);
    if (e.shiftKey) {
        openComposer(setup, actor);
    } else {
        void executeProcedure(setup, actor as never);
    }
}

function poolClass(key: string): string {
    if (!composerState?.isOpen) return "attribute-value button";
    if (composerState.selectedPoolKey === key) return "attribute-value button pool-active";
    return "attribute-value button pool-pick-me";
}

function focusClass(key: string): string {
    if (!composerState?.isOpen) return "attribute-value";
    const allowed = composerState.focusOptions.some(option => option.key === key);
    if (!allowed) return "attribute-value";
    if (composerState.selectedFocusKey === key) return "attribute-value button pool-active";
    return "attribute-value button pool-pick-me";
}

function onFocusCardClick(focusPool: { id: string; available: number }): void {
    if (!composerState?.isOpen) return;
    const key = `focus:${focusPool.id}`;
    const allowed = composerState.focusOptions.some(option => option.key === key);
    if (!allowed) return;
    selectFocus(key, focusPool.available);
}

$effect(() => {
    const preview = (key: string, fallback: number) =>
        $isShoppingState ? ($attributePreview?.values?.[key] ?? fallback) : fallback;

    const int = preview("intelligence", $intelligence);
    const qck = preview("quickness", $quickness);
    const pools = attributePools({
        intelligence: int,
        quickness: qck,
        willpower: preview("willpower", $willpower),
        charisma: preview("charisma", $charisma),
        magic: preview("magic", $magic),
    });

    controlValue.set(Math.floor((int + qck) * 0.5));
    combatValue.set(pools.combat);
    astralValue.set(pools.astral);
    spellValue.set(pools.spell);
});

const garageStore = storeManager.GetROStore<GarageEntry[]>(actor, "garage");

$effect(() => {
    const riggingEntry = $garageStore.find((entry) => entry.seated && entry.jackedIn) ?? null;
    const rcDeck = riggingEntry ? (actor as any).items?.get(riggingEntry.vcrId) : null;
    hasRiggerInterface = !!rcDeck;
    controlValue.set(
        rcDeck ? $reaction + Number(rcDeck.system?.level ?? 0) * 2 : 0,
    );
});
</script>

<Foldout label={localize(localization.dicePools)}>
    <div class="stat-card-grid">
        <StatCard label={localize(localization?.combat)} onclick={(e) => onPoolCardClick(e, "combat", localize(localization?.combat), combatAvail)}>
            <span class={poolClass("combat")}>{combatAvail}</span>
        </StatCard>

        {#if alwaysShowMainPools || hasRiggerInterface}
            <StatCard label={localize(localization?.control)} onclick={(e) => onPoolCardClick(e, "control", localize(localization?.control), controlAvail)}>
                <span class={poolClass("control")}>{controlAvail}</span>
            </StatCard>
        {/if}

        {#if alwaysShowMainPools || hasAstralPool}
            <StatCard label={localize(localization?.astral)} onclick={(e) => onPoolCardClick(e, "astral", localize(localization?.astral), astralAvail)}>
                <span class={poolClass("astral")}>{astralAvail}</span>
            </StatCard>
        {/if}
        {#if alwaysShowMainPools || hasSpellPool}
            <StatCard label={localize(localization?.spell)} onclick={(e) => onPoolCardClick(e, "spell", localize(localization?.spell), spellAvail)}>
                <span class={poolClass("spell")}>{spellAvail}</span>
            </StatCard>
        {/if}

        {#if alwaysShowMainPools || hasHackerInterface}
            <StatCard label={localize(localization?.hacking)} onclick={(e) => onPoolCardClick(e, "hacking", localize(localization?.hacking), hackingAvail)}>
                <span class={poolClass("hacking")}>{hackingAvail}</span>
            </StatCard>
        {/if}

        {#each focusPools as focusPool (focusPool.id)}
            <StatCard label={focusPool.name} onclick={composerState?.isOpen ? () => onFocusCardClick(focusPool) : undefined}>
                <span class={focusClass(`focus:${focusPool.id}`)}>{focusPool.available}</span>
            </StatCard>
        {/each}
    </div>
</Foldout>
