<script lang="ts">
   import { untrack } from "svelte";
   import { StoreManager } from "../../../utilities/StoreManager.svelte";
   import type { IStoreManager } from "../../../utilities/IStoreManager";
   import { FLAGS } from "../../../constants/flags";
   import CreationPointList from "../../common-components/CreationPointList.svelte";
   import { get } from "svelte/store";
   import { naturalRating } from "../../../services/character-creation/actorAttributes";
   import { requirePlayableAttributes } from "../../../services/character-creation/completeCharacterCreation";

   type LockModalState = {
      open: boolean;
      locking: boolean;
   };

   const { actor: _actor } = $props<{ actor: Actor; config?: any }>();
   const actor = untrack(() => _actor);
   const storeManager: IStoreManager = StoreManager.Instance as IStoreManager;
   const creationPointsStore = storeManager.GetRWStore<number>(actor, "creation.attributePoints");
   const activePoints = storeManager.GetRWStore<number>(actor, "creation.activePoints");
   const knowledgePoints = storeManager.GetRWStore<number>(actor, "creation.knowledgePoints");
   const languagePoints = storeManager.GetRWStore<number>(actor, "creation.languagePoints");
   const attributeLocked = storeManager.GetFlagStore(
      actor,
      FLAGS.ACTOR.ATTRIBUTE_ASSIGNMENT_LOCKED,
      false,
   );
   const lockModalState = storeManager.GetShallowStore<LockModalState>(
      actor,
      "attributeLockModalState",
      { open: false, locking: false },
   );

   const pointList = $derived([
      { value: $creationPointsStore, text: "Attribute Points" },
      { value: $activePoints,        text: "Active Skills"    },
      { value: $knowledgePoints,     text: "Knowledge Skills" },
      { value: $languagePoints,      text: "Language Skills"  },
   ]);

   let pendingLockModal = $state(false);

   function hasOpenSkillEditors(): boolean {
      return Object.values(ui.windows as unknown as Record<string, { id?: string }>).some(
         (app) => app.id?.startsWith(`sr3e-active-skill-editor-${actor.id}-`)
      );
   }

   async function showLockModal(): Promise<void> {
      const state = get(lockModalState);
      if (state.open || state.locking || $attributeLocked) return;
      if (!requirePlayableAttributes(actor)) return;
      lockModalState.set({ open: true, locking: false });
      let confirmedLock = false;

      try {
         const confirmed = await foundry.applications.api.DialogV2.confirm({
            window: { title: "Complete Attribute Assignment?" },
            content:
               "<p>You have spent all your attribute points.</p><p>Lock attributes and proceed to skill assignment?</p>",
            rejectClose: false,
         });

         if (confirmed) {
            confirmedLock = true;
            lockModalState.set({ open: false, locking: true });
            await attributeLocked.update(() => true);
            const finalInt = naturalRating(actor, "intelligence");
            $knowledgePoints = finalInt * 5;
            $languagePoints = Math.floor(finalInt * 1.5);
         }
      } finally {
         if (confirmedLock) return;
         lockModalState.set({ open: false, locking: false });
      }
   }
   $effect(() => {
      const attrPoints = $creationPointsStore;
      const state = get(lockModalState);
      if (attrPoints !== 0 || $attributeLocked || state.open || state.locking) return;

      if (hasOpenSkillEditors()) {
         pendingLockModal = true;
         return;
      }

      pendingLockModal = false;
      (async () => { await showLockModal(); })();
   });
   $effect(() => {
      const hookId = Hooks.on("closeApplication", () => {
         if (pendingLockModal && !hasOpenSkillEditors()) {
            pendingLockModal = false;
            (async () => { await showLockModal(); })();
         }
      });
      return () => { Hooks.off("closeApplication", hookId); };
   });
</script>

<CreationPointList points={pointList} containerCSS="attribute-point-assignment" />
