<script lang="ts">
   import { localize } from "../../../services/utilities";
   import { quickEditAccessStore, setQuickEditAccess } from "../../../services/quick-edit/quickEditAccess";
   import Switch from "../../common-components/Switch.svelte";

   const { GMSCREEN, ACTOR_TYPES } = CONFIG.SR3E;
   const players = (Array.from(game.users as any) as any[]).filter((user) => !user.isGM);

   function onToggle(userId: string, event: Event): void {
      void setQuickEditAccess(userId, (event.currentTarget as HTMLInputElement).checked);
   }
</script>

<div class="karma-manager">
   {#if players.length > 0}
      <table class="karma-manager__table">
         <thead>
            <tr>
               <th>{localize(GMSCREEN.player)}</th>
               <th>{localize(ACTOR_TYPES.character)}</th>
               <th>{localize(GMSCREEN.quickedit)}</th>
            </tr>
         </thead>
         <tbody>
            {#each players as player (player.id)}
               <tr>
                  <td>{player.name}</td>
                  <td>{player.character?.name ?? "–"}</td>
                  <td>
                     <Switch
                        checked={$quickEditAccessStore[player.id] ?? false}
                        ariaLabel={`${localize(GMSCREEN.quickedit)}: ${player.name}`}
                        onChange={(event) => onToggle(player.id, event)}
                     />
                  </td>
               </tr>
            {/each}
         </tbody>
      </table>
   {:else}
      <p>{localize(GMSCREEN.noplayers)}</p>
   {/if}
</div>
