<script lang="ts">
import { localize } from "../../../services/utilities";
import { CharacterQuickEditSheet } from "../../../sheets/actors/CharacterQuickEditSheet";

let { actor }: { actor: Actor } = $props();
</script>

<button
   type="button"
   class="character-name-button"
   title={localize(CONFIG.SR3E.GMSCREEN.quickedit)}
   onclick={() => CharacterQuickEditSheet.open(actor)}
>{actor.name}</button>
