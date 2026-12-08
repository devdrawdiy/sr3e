<script lang="ts">
import { PRIORITY_TABLES } from "../../../types/character-creation";
import { randomizeAttributes } from "../../services/character-creation/AttributeRandomizerService";
import {
   BUYABLE_ATTRIBUTES,
   isBelowMinimum,
   racialModifiers,
   type AttributeValues,
} from "../../services/character-creation/attributeRules";
import { localize } from "../../services/utilities";
import AttributeValue from "../actors/actor-components/AttributeValue.svelte";
import StatCard from "../actors/actor-components/StatCard.svelte";

interface Props {
   metatypeId: string;
   attributePriority: string;
   generatedAttributes: AttributeValues | null;
   onRandomize?: () => void;
   onClear?: () => void;
}

let {
   metatypeId,
   attributePriority,
   generatedAttributes = $bindable(null),
   onRandomize,
   onClear,
}: Props = $props();

const localization = $derived(CONFIG.SR3E.ATTRIBUTES);

const metatypeItem = $derived(
   metatypeId ? (game.items?.get(metatypeId) as Item | undefined) : undefined,
);

const modifiers = $derived(racialModifiers(metatypeItem));

const totalPoints = $derived(
   PRIORITY_TABLES.attributes.find((entry) => entry.priority === attributePriority)?.points,
);

const canRandomize = $derived(!!metatypeItem && totalPoints !== undefined);

function handleRandomize(): void {
   if (!metatypeItem || totalPoints === undefined) return;
   generatedAttributes = randomizeAttributes(totalPoints, modifiers);
   // A re-roll invalidates any skill points already spent against the old attribute
   // values (their cost depends on the linked attribute's rating) — cascade the clear.
   onRandomize?.();
}

function handleClear(): void {
   generatedAttributes = null;
   onClear?.();
}
</script>

<div class="attribute-randomizer">
   <div class="character-creation-buttonpanel">
      <button type="button" disabled={!canRandomize} onclick={handleRandomize}>
         <i class="fas fa-dice"></i>
         Randomize
      </button>

      <button type="button" disabled={!generatedAttributes} onclick={handleClear}>
         <i class="fas fa-eraser"></i>
         Clear
      </button>
   </div>

   {#if generatedAttributes}
      <div class="attribute-grid">
         {#each BUYABLE_ATTRIBUTES as key}
            <StatCard label={localize(localization[key as keyof typeof localization])}>
               <AttributeValue
                  value={generatedAttributes[key]}
                  parenthetical={modifiers[key]}
                  deficient={isBelowMinimum(generatedAttributes[key], modifiers[key])}
               />
            </StatCard>
         {/each}
      </div>
   {/if}
</div>
