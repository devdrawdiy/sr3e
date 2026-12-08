<script lang="ts">
import { onDestroy, untrack } from "svelte";
import type { IStoreManager } from "../../../utilities/IStoreManager";
import { StoreManager } from "../../../utilities/StoreManager.svelte";
import LabeledNumberInput from "../../items/LabeledNumberInput.svelte";

/** Edits one stored number. Pass `updatesFor` when the edit has to carry related fields with it. */
interface Props {
   document: Actor | Item;
   path: string;
   label: string;
   max?: number;
   step?: string;
   integer?: boolean;
   updatesFor?: (value: number) => Record<string, unknown>;
}

let { document: _document, path: _path, label, max, step = "1", integer = true, updatesFor }: Props = $props();
const document = untrack(() => _document);
const path = untrack(() => _path);

const storeManager: IStoreManager = StoreManager.Instance as IStoreManager;
storeManager.Subscribe(document as never);
onDestroy(() => storeManager.Unsubscribe(document as never));

const value = storeManager.GetROStore<number>(document as never, path);

function commit(edited: number): void {
   const updates = updatesFor?.(edited) ?? { [`system.${path}`]: edited };
   void (document as any).update(updates, { render: false });
}
</script>

<LabeledNumberInput key={path} {label} value={$value} min={0} {max} {step} {integer} onUpdate={commit} />
