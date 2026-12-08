<script lang="ts">
import { onDestroy, untrack } from "svelte";
import { localize } from "../../../services/utilities";
import type { SkillCategory } from "../../../services/quick-edit/skillList";
import type { IStoreManager } from "../../../utilities/IStoreManager";
import { StoreManager } from "../../../utilities/StoreManager.svelte";
import LabeledNumberInput from "../../items/LabeledNumberInput.svelte";
import QuickEditNumber from "./QuickEditNumber.svelte";

type Specialization = { name: string; value: number };

let { skill: _skill, category: _category }: { skill: Item; category: SkillCategory } = $props();
const skill = untrack(() => _skill);
const category = untrack(() => _category);
const skillPath = `${category}Skill`;

const storeManager: IStoreManager = StoreManager.Instance as IStoreManager;
storeManager.Subscribe(skill);
onDestroy(() => storeManager.Unsubscribe(skill));

const specializations = storeManager.GetROStore<Specialization[]>(skill, `${skillPath}.specializations`);

function setSpecialization(editedIndex: number, value: number): void {
   const updated = $specializations.map((spec, index) => ({ name: spec.name, value: index === editedIndex ? value : spec.value }));
   void (skill as any).update({ [`system.${skillPath}.specializations`]: updated }, { render: false });
}
</script>

<div class="quick-edit-skill">
   <QuickEditNumber document={skill} path={`${skillPath}.value`} label={skill.name ?? ""} />
   {#if category === "language"}
      <div class="quick-edit-subskill">
         <QuickEditNumber document={skill} path="languageSkill.readwrite.value" label={localize(CONFIG.SR3E.SKILL.readwrite)} />
      </div>
   {/if}
   {#each $specializations as specialization, index (index)}
      <div class="quick-edit-subskill">
         <LabeledNumberInput
            key={`specialization-${index}`}
            label={specialization.name}
            value={specialization.value}
            min={0}
            integer
            onUpdate={(value) => setSpecialization(index, value)}
         />
      </div>
   {/each}
</div>
