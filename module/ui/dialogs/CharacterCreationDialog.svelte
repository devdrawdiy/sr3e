<script lang="ts">
   import { CharacterCreationService } from "../../services/character-creation/CharacterCreationService";
   import { AGE_PHASES } from "../../../types/character-creation";
   import { untrack } from "svelte";
   import SheetCard from "../common-components/SheetCard.svelte";
   import PackeryGrid from "../common-components/PackeryGrid.svelte";
   import LabeledDropdown from "../items/LabeledDropdown.svelte";
   import LabeledBoolean from "../items/LabeledBoolean.svelte";
   import { pickImagePath } from "../../services/utilities";
   import AttributeRandomizerComponent from "./AttributeRandomizerComponent.svelte";
   import { applyModifiers, attributesBelowMinimum, mapAttributes, minimumPurchase, metatypeModifiers, type AttributeValues } from "../../services/character-creation/attributeRules";
   import { magicSkillsFor } from "../../services/character-creation/magicSkills";
   import { SkillTicks } from "../../services/character-creation/SkillTicks.svelte";
   import SkillCategoryChecklist from "./SkillCategoryChecklist.svelte";
   import PriorityPointsField from "./PriorityPointsField.svelte";
   import { emptyPointChoice, pointsFor, withoutRepeats } from "../../services/character-creation/priorityPoints";
   import type { SkillSelection } from "../../services/character-creation/SkillRandomizerService";

   const { actorName: _actorName, onSubmit, onCancel } = $props<{
      actorName: string;
      config: typeof CONFIG.SR3E;
      onSubmit: (result: any) => void;
      onCancel: () => void;
   }>();

   const actorName = untrack(() => _actorName);
   const creationService = CharacterCreationService.Instance();
   let characterName = $state(actorName);
   let characterAge = $state(25);
   let characterHeight = $state(175);
   let characterWeight = $state(75);
   let selectedMetatype = $state("");
   let selectedMagic = $state("");
   let freePriorities = $state(false);
   let attributeChoice = $state.raw(emptyPointChoice());
   let skillChoice = $state.raw(emptyPointChoice());
   let resourceChoice = $state.raw(emptyPointChoice());
   const attributePoints = $derived(pointsFor("attributes", attributeChoice));
   const skillPoints = $derived(pointsFor("skills", skillChoice));
   const startingNuyen = $derived(pointsFor("resources", resourceChoice));
   let extendedRandomization = $state(false);
   let generatedAttributes = $state<AttributeValues | null>(null);
   let activeSkillSelections = $state<SkillSelection[]>([]);
   let knowledgeSkillSelections = $state<SkillSelection[]>([]);
   let languageSkillSelections = $state<SkillSelection[]>([]);
   let skillsResetKey = $state(0);
   const skillTicks = new SkillTicks();
   const magicSkills = $derived(magicSkillsFor(selectedMagic));
   const skillSelections = $derived([
      ...activeSkillSelections,
      ...knowledgeSkillSelections,
      ...languageSkillSelections,
   ]);
   const metatypeOptions = creationService.getMetatypes();
   const magicOptions = creationService.getMagics();
   const canCreate = $derived(
      selectedMetatype &&
         selectedMagic &&
         attributePoints !== undefined &&
         skillPoints !== undefined &&
         startingNuyen !== undefined,
   );

   const metatypeItem = $derived(
      game.items?.get(selectedMetatype) as Item | undefined,
   );
   const modifiers = $derived(metatypeModifiers(metatypeItem));
   const minimumAttributePoints = $derived(
      Object.values(mapAttributes((key) => minimumPurchase(modifiers[key]))).reduce((total, points) => total + points, 0),
   );
   const naturalAttributes = $derived(
      generatedAttributes ? applyModifiers(generatedAttributes, modifiers) : null,
   );
   const hasPlayableRoll = $derived(
      generatedAttributes !== null && attributesBelowMinimum(generatedAttributes, modifiers).length === 0,
   );
   const defaultCharacterIcon = "systems/sr3e/textures/svgrepo/person-circle-svgrepo-com.svg";
   const metatypeImage = $derived(metatypeItem?.img || defaultCharacterIcon);
   const metatypeName = $derived(metatypeItem?.name || "");

   let customImage = $state("");
   const characterImage = $derived(customImage || metatypeImage);

   async function handleImageClick() {
      customImage = await pickImagePath(characterImage);
   }

   const ageMin = 0;
   const ageMax = $derived((metatypeItem?.system as any)?.agerange?.max ?? 100);
   const lifespan = $derived(ageMax - ageMin);

   const currentPhase = $derived(() => {
      const normalizedAge = (characterAge - ageMin) / lifespan;
      const phase = AGE_PHASES.find(
         (p) => normalizedAge >= p.from && normalizedAge <= p.to,
      );
      return phase?.text ?? "";
   });

   const metatypePriority = $derived(
      metatypeOptions.find((o) => o.foundryitemid === selectedMetatype)?.priority ?? "",
   );
   const magicPriority = $derived(
      magicOptions.find((o) => o.foundryitemid === selectedMagic)?.priority ?? "",
   );
   const usedPriorities = $derived(
      freePriorities
         ? []
         : [metatypePriority, magicPriority, attributeChoice.priority, skillChoice.priority, resourceChoice.priority],
   );

   $effect(() => {
      selectedMetatype;
      attributePoints;
      generatedAttributes = null;
   });

   $effect(() => {
      const access = magicSkills;
      untrack(() => skillTicks.applyMagicAccess(access));
   });

   // Rolled skills were paid for from the previous amount, so a new one invalidates them.
   $effect(() => {
      skillPoints;
      untrack(resetSkillRatings);
   });

   function handleSubmit(event: Event) {
      event.preventDefault();
      onSubmit({
         name: characterName,
         img: characterImage,
         metatypeId: selectedMetatype,
         magicId: selectedMagic,
         attributePoints,
         skillPoints,
         startingNuyen,
         age: characterAge,
         height: characterHeight,
         weight: characterWeight,
         generatedAttributes: generatedAttributes ?? undefined,
         skillSelections: hasPlayableRoll && skillSelections.length > 0 ? skillSelections : undefined,
      });
   }

   function handleRandomize() {
      const combo = creationService.generateRandomPriorities({
         metatypeOptions,
         magicOptions,
      });

      const metaOpts = metatypeOptions.filter(
         (m) => m.priority === combo.metatype,
      );
      const magicOpts = magicOptions.filter((m) => m.priority === combo.magic);
      if (metaOpts.length === 0 || magicOpts.length === 0) {
         return;
      }

      selectedMetatype =
         metaOpts[Math.floor(Math.random() * metaOpts.length)].foundryitemid;
      selectedMagic =
         magicOpts[Math.floor(Math.random() * magicOpts.length)].foundryitemid;
      attributeChoice = { ...attributeChoice, priority: combo.attribute };
      skillChoice = { ...skillChoice, priority: combo.skills };
      resourceChoice = { ...resourceChoice, priority: combo.resources };

      const item = game.items?.get(selectedMetatype);
      if (item) {
         const sys = item.system as any;
         const ageRange = sys?.agerange ?? { min: 0, max: 100, average: 50 };
         characterAge = Math.floor(
            ageRange.min + (ageRange.max - ageRange.min) * Math.random(),
         );

         const h = sys?.physical?.height ?? {
            min: 150,
            max: 200,
            average: 175,
         };
         characterHeight = Math.floor(h.min + (h.max - h.min) * Math.random());

         const w = sys?.physical?.weight ?? { min: 50, max: 100, average: 75 };
         characterWeight = Math.floor(w.min + (w.max - w.min) * Math.random());
      }
   }

   function handleClear() {
      customImage = "";
      selectedMetatype = "";
      selectedMagic = "";
      attributeChoice = emptyPointChoice();
      skillChoice = emptyPointChoice();
      resourceChoice = emptyPointChoice();
      characterAge = 25;
      characterHeight = 175;
      characterWeight = 75;
      resetSkillRatings();
      generatedAttributes = null;
   }

   // Skills are randomized against final attribute values, so new or cleared attributes
   // invalidate any skill roll. Which skills are switched on lives in skillTicks and is kept.
   function resetSkillRatings() {
      activeSkillSelections = [];
      knowledgeSkillSelections = [];
      languageSkillSelections = [];
      skillsResetKey++;
   }

   function handleFreePrioritiesChange(enabled: boolean) {
      freePriorities = enabled;
      if (!enabled) restoreStandardPriorities();
   }

   function restoreStandardPriorities() {
      const [, magic, attribute, skill, resource] = withoutRepeats([
         metatypePriority,
         magicPriority,
         attributeChoice.priority,
         skillChoice.priority,
         resourceChoice.priority,
      ]);
      if (!magic) selectedMagic = "";
      attributeChoice = { priority: attribute ?? "", override: null };
      skillChoice = { priority: skill ?? "", override: null };
      resourceChoice = { priority: resource ?? "", override: null };
   }

   function handleExtendedRandomizationChange(enabled: boolean) {
      extendedRandomization = enabled;
      if (!enabled) {
         resetSkillRatings();
         generatedAttributes = null;
      }
   }
</script>

<form onsubmit={handleSubmit}>
   <PackeryGrid>
      <SheetCard>
         <div class="image-mask">
            <img
               src={characterImage}
               role="presentation"
               data-edit="img"
               title={metatypeName}
               alt={metatypeName}
               onclick={handleImageClick}
            />
         </div>
         <div class="large-input-wrapper">
            <div class="large-input-background"></div>
            <input
               class="large"
               type="text"
               bind:value={characterName}
               placeholder="Enter character name"
            />
         </div>
      </SheetCard>
      <SheetCard>
         <div class="stat-grid single-column">
            <div class="stat-card stat-field-card labeled-slider">
               <div class="stat-card-background"></div>
               <div class="title-container">
                  <h4 class="no-margin uppercase">Age: {characterAge} ({currentPhase()})</h4>
               </div>
               <div class="slider-wrapper">
                  <div class="slider-track"></div>
                  <input
                     type="range"
                     min={ageMin}
                     max={ageMax}
                     step="1"
                     bind:value={characterAge}
                  />
               </div>
            </div>

            <div class="stat-card stat-field-card labeled-slider">
               <div class="stat-card-background"></div>
               <div class="title-container">
                  <h4 class="no-margin uppercase">Height: {characterHeight} cm</h4>
               </div>
               <div class="slider-wrapper">
                  <div class="slider-track"></div>
                  <input
                     type="range"
                     min={(metatypeItem?.system as any)?.physical?.height?.min ?? 0}
                     max={(metatypeItem?.system as any)?.physical?.height?.max ?? 200}
                     step="1"
                     bind:value={characterHeight}
                  />
               </div>
            </div>

            <div class="stat-card stat-field-card labeled-slider">
               <div class="stat-card-background"></div>
               <div class="title-container">
                  <h4 class="no-margin uppercase">Weight: {characterWeight} kg</h4>
               </div>
               <div class="slider-wrapper">
                  <div class="slider-track"></div>
                  <input
                     type="range"
                     min={(metatypeItem?.system as any)?.physical?.weight?.min ?? 0}
                     max={(metatypeItem?.system as any)?.physical?.weight?.max ?? 200}
                     step="1"
                     bind:value={characterWeight}
                  />
               </div>
            </div>
         </div>
      </SheetCard>
      <SheetCard>
         <div class="title-container">
            <h4 class="no-margin uppercase">Priority</h4>
         </div>
         <div class="stat-grid single-column">
            <LabeledBoolean
               key="freePriorities"
               label="Free Priorities"
               value={freePriorities}
               onUpdate={handleFreePrioritiesChange}
            />

            <LabeledDropdown
               key="metatype"
               label="Metatype"
               value={selectedMetatype}
               options={metatypeOptions.map((meta) => ({
                  value: meta.foundryitemid,
                  label: `${meta.priority}: ${meta.name}`,
               }))}
               onUpdate={(val) => (selectedMetatype = val)}
            />

            <div class="stat-card stat-field-card labeled-field-card">
               <div class="stat-card-background"></div>
               <div class="title-container">
                  <h4 class="no-margin uppercase">Magic Tradition</h4>
               </div>
               <div class="select-wrapper">
                  <div class="select-background"></div>
                  <select bind:value={selectedMagic}>
                     <option value="" disabled selected hidden>Choose an option</option>
                     {#each magicOptions as magic}
                        <option
                           value={magic.foundryitemid}
                           disabled={usedPriorities.includes(magic.priority) &&
                              magic.foundryitemid !== selectedMagic}
                        >
                           {magic.priority}: {magic.name}
                        </option>
                     {/each}
                  </select>
               </div>
            </div>

            <PriorityPointsField
               label="Attribute Points"
               category="attributes"
               bind:choice={attributeChoice}
               {usedPriorities}
               allowOverride={freePriorities}
               minOverride={minimumAttributePoints}
            />
            <PriorityPointsField
               label="Skill Points"
               category="skills"
               bind:choice={skillChoice}
               {usedPriorities}
               allowOverride={freePriorities}
            />
            <PriorityPointsField
               label="Resources"
               category="resources"
               bind:choice={resourceChoice}
               {usedPriorities}
               allowOverride={freePriorities}
            />

            <LabeledBoolean
               key="extendedRandomization"
               label="Extended Randomization"
               value={extendedRandomization}
               onUpdate={handleExtendedRandomizationChange}
            />

            {#if extendedRandomization}
               <div class="master-toggle">
                  <LabeledBoolean
                     key="rememberSkillChoices"
                     label="Remember Skill Choices"
                     value={skillTicks.isRemembered}
                     onUpdate={(val) => skillTicks.remember(val)}
                  />
               </div>
            {/if}

            <div class="character-creation-buttonpanel">
               <button type="button" onclick={handleRandomize}>
                  <i class="fas fa-dice"></i>
                  Randomize
               </button>

               <button type="button" onclick={handleClear}>
                  <i class="fas fa-eraser"></i>
                  Clear
               </button>
            </div>
         </div>
      </SheetCard>
      {#if extendedRandomization}
         <SheetCard>
            <div class="title-container">
               <h4 class="no-margin uppercase">Attributes</h4>
            </div>
            <AttributeRandomizerComponent
               metatypeId={selectedMetatype}
               {attributePoints}
               bind:generatedAttributes
               onRandomize={resetSkillRatings}
               onClear={resetSkillRatings}
            />
         </SheetCard>
         {#if hasPlayableRoll}
            <SheetCard>
               {#key skillsResetKey}
                  <SkillCategoryChecklist
                     category="active"
                     label="Active"
                     ticks={skillTicks}
                     unavailableSkillIds={magicSkills.denied}
                     skillPoints={skillPoints ?? 0}
                     generatedAttributes={naturalAttributes}
                     bind:skillSelections={activeSkillSelections}
                  />
               {/key}
            </SheetCard>
            <SheetCard>
               {#key skillsResetKey}
                  <SkillCategoryChecklist
                     category="knowledge"
                     label="Knowledge"
                     ticks={skillTicks}
                     skillPoints={skillPoints ?? 0}
                     generatedAttributes={naturalAttributes}
                     bind:skillSelections={knowledgeSkillSelections}
                  />
               {/key}
            </SheetCard>
            <SheetCard>
               {#key skillsResetKey}
                  <SkillCategoryChecklist
                     category="language"
                     label="Language"
                     ticks={skillTicks}
                     skillPoints={skillPoints ?? 0}
                     generatedAttributes={naturalAttributes}
                     bind:skillSelections={languageSkillSelections}
                  />
               {/key}
            </SheetCard>
         {/if}
      {/if}
      <SheetCard>
         <div class="character-creation-buttonpanel">
            <button type="button" onclick={onCancel}>
               <i class="fas fa-times"></i>
               Cancel
            </button>

            <button type="submit" class="submit" disabled={!canCreate}>
               <i class="fas fa-check"></i>
               Create Character
            </button>
         </div>
      </SheetCard>
   </PackeryGrid>
</form>
