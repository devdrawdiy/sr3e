<script lang="ts">
   import SheetCard from "../common-components/SheetCard.svelte";
   import KarmaManager from "./game-master-screen/KarmaManager.svelte";
   import TimeManager from "./game-master-screen/TimeManager.svelte";
   import PoolManager from "./game-master-screen/PoolManager.svelte";
   import PlayerManager from "./game-master-screen/PlayerManager.svelte";
   import { localize } from "../../services/utilities";

   let activeTab = $state<"karma" | "pools" | "players">("karma");
</script>

<div class="game-master-screen">
   <SheetCard>
      <div class="game-master-screen__panel game-master-screen__panel--primary">
         <div class="skills-register">
            <button
               type="button"
               class="skills-register-tab"
               class:active={activeTab === "karma"}
               onclick={() => (activeTab = "karma")}
            ><span>Karma</span></button>
            <button
               type="button"
               class="skills-register-tab"
               class:active={activeTab === "pools"}
               onclick={() => (activeTab = "pools")}
            ><span>Dice Pools</span></button>
            <button
               type="button"
               class="skills-register-tab"
               class:active={activeTab === "players"}
               onclick={() => (activeTab = "players")}
            ><span>{localize(CONFIG.SR3E.GMSCREEN.players)}</span></button>
         </div>
         <div class="skills-content">
            <div class="skills-content-inner">
               {#if activeTab === "karma"}
                  <KarmaManager />
               {:else if activeTab === "pools"}
                  <PoolManager />
               {:else}
                  <PlayerManager />
               {/if}
            </div>
         </div>
      </div>
   </SheetCard>
   <SheetCard>
      <div class="game-master-screen__panel">
         <TimeManager />
      </div>
   </SheetCard>
</div>
