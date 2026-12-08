<script lang="ts">
   import { PRIORITY_TABLES } from "../../../types/character-creation";
   import type { PointCategory, PointChoice } from "../../services/character-creation/priorityPoints";
   import { numberInputValue } from "../items/numberInputValue";

   let {
      label,
      category,
      choice = $bindable(),
      usedPriorities,
      allowOverride,
      minOverride = 0,
   }: {
      label: string;
      category: PointCategory;
      choice: PointChoice;
      usedPriorities: string[];
      allowOverride: boolean;
      minOverride?: number;
   } = $props();

   function setOverride(event: Event): void {
      const input = event.currentTarget as HTMLInputElement;
      const override = numberInputValue(input.value, { min: minOverride, integer: true });
      input.value = String(override ?? "");
      choice = { ...choice, override };
   }
</script>

<div class="stat-card stat-field-card labeled-field-card" class:inactive={choice.override !== null}>
   <div class="stat-card-background"></div>
   <div class="title-container">
      <h4 class="no-margin uppercase">{label}</h4>
   </div>
   <div class="select-wrapper">
      <div class="select-background"></div>
      <select
         aria-label={label}
         disabled={choice.override !== null}
         bind:value={() => choice.priority, (priority) => (choice = { ...choice, priority })}
      >
         <option value="" disabled hidden>Choose an option</option>
         {#each PRIORITY_TABLES[category] as { priority, points } (priority)}
            <option value={priority} disabled={usedPriorities.includes(priority) && priority !== choice.priority}>
               {priority}: {points}
            </option>
         {/each}
      </select>
   </div>
</div>

{#if allowOverride}
   <div class="stat-card stat-field-card labeled-field-card">
      <div class="stat-card-background"></div>
      <div class="title-container">
         <h4 class="no-margin uppercase">Custom {label}</h4>
      </div>
      <div class="select-wrapper">
         <div class="select-background"></div>
         <input
            type="number"
            step="1"
            min={minOverride}
            aria-label={`Custom ${label}`}
            placeholder="Custom"
            value={choice.override ?? ""}
            onchange={setOverride}
         />
      </div>
   </div>
{/if}
