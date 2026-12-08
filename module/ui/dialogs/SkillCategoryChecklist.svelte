<script lang="ts">
import { SkillRepository, type SkillOption } from "../../services/character-creation/SkillRepository";
import type { SkillTicks } from "../../services/character-creation/SkillTicks.svelte";
import { randomizeSkills, type SkillSelection } from "../../services/character-creation/SkillRandomizerService";
import { CreationPointsService } from "../../services/character-creation/CreationPointsService";
import type { AttributeValues, BuyableAttributeKey } from "../../services/character-creation/attributeRules";
import type { SkillCategory } from "../../services/character-creation/SkillSpendingService";
import LabeledBoolean from "../items/LabeledBoolean.svelte";
import SkillRandomValueDisplay from "./SkillRandomValueDisplay.svelte";

interface Props {
   category: SkillCategory;
   label: string;
   ticks: SkillTicks;
   unavailableSkillIds?: string[];
   skillPoints: number;
   generatedAttributes: AttributeValues | null;
   skillSelections: SkillSelection[];
}

let {
   category,
   label,
   ticks,
   unavailableSkillIds = [],
   skillPoints,
   generatedAttributes,
   skillSelections = $bindable([]),
}: Props = $props();

const skillRepo = SkillRepository.Instance();
const pointsService = CreationPointsService.Instance();

const catalog: SkillOption[] = $derived(skillRepo.getSkillsByCategory(category));

const tickedSkills = $derived(catalog.filter((skill) => ticks.has(skill.foundryitemid)));
const availableSkillIds = $derived(
   catalog.map((skill) => skill.foundryitemid).filter((id) => !unavailableSkillIds.includes(id)),
);
const allTicked = $derived(availableSkillIds.length > 0 && availableSkillIds.every((id) => ticks.has(id)));

let ratings = $state<Record<string, number>>({});

const canRandomize = $derived(!!generatedAttributes);

function pool(): number {
   if (!generatedAttributes) return 0;
   if (category === "active") {
      return pointsService.getDistributedSkillPoints(skillPoints, "active");
   }
   if (category === "knowledge") return generatedAttributes.intelligence * 5;
   return Math.floor(generatedAttributes.intelligence * 1.5);
}

function linkedAttrRatingFor(skill: SkillOption): number {
   if (!generatedAttributes) return 0;
   if (category !== "active") return generatedAttributes.intelligence;
   return generatedAttributes[skill.linkedAttribute as BuyableAttributeKey] ?? 1;
}

function toggleSkill(skillId: string, on: boolean): void {
   ticks.choose([skillId], on);
   ratings = { ...ratings, [skillId]: 0 };
}

function toggleAll(on: boolean): void {
   if (on) ticks.choose(availableSkillIds, true);
   else clear();
}

function randomize(): void {
   if (!generatedAttributes) return;

   ratings = randomizeSkills(
      pool(),
      tickedSkills.map((skill) => ({ id: skill.foundryitemid, linkedAttrRating: linkedAttrRatingFor(skill) })),
   );
}

function clear(): void {
   ticks.choose(catalog.map((skill) => skill.foundryitemid), false);
   ratings = {};
}

$effect(() => {
   skillSelections = tickedSkills.map(({ foundryitemid }) => ({
      skillItemId: foundryitemid,
      category,
      rating: ratings[foundryitemid] ?? 0,
   }));
});
</script>

<div class="skills-checklist-category">
   <div class="title-container">
      <h4 class="no-margin uppercase">{label} Skills</h4>
   </div>

   <div class="skills-checklist-list">
      {#each catalog as skill (skill.foundryitemid)}
         <SkillRandomValueDisplay
            label={skill.name}
            checked={ticks.has(skill.foundryitemid)}
            value={ticks.has(skill.foundryitemid) ? (ratings[skill.foundryitemid] ?? 0) : undefined}
            onChange={(on) => toggleSkill(skill.foundryitemid, on)}
         />
      {/each}
   </div>

   <div class="master-toggle skills-checklist-all">
      <LabeledBoolean
         key="allSkills"
         label={`All ${label} Skills`}
         value={allTicked}
         disabled={availableSkillIds.length === 0}
         onUpdate={toggleAll}
      />
   </div>

   <div class="character-creation-buttonpanel">
      <button type="button" class:highlighted={canRandomize} disabled={!canRandomize} onclick={randomize}>
         <i class="fas fa-dice"></i>
         Randomize
      </button>
      <button type="button" onclick={clear}>
         <i class="fas fa-eraser"></i>
         Clear
      </button>
   </div>
</div>
