import { derived, readable, type Readable } from "svelte/store";
import { FLAGS } from "../../constants/flags";
import { StoreManager } from "../../utilities/StoreManager.svelte";
import type { IStoreManager } from "../../utilities/IStoreManager";
import { findMetatype } from "./actorAttributes";
import { metatypeModifiers, type AttributeValues } from "./attributeRules";

const ITEM_EVENTS = ["createItem", "updateItem", "deleteItem"] as const;

/** Metatype modifiers of the actor's metatype, following item changes. */
export function metatypeModifiersStore(actor: Actor): Readable<AttributeValues> {
	const current = () => metatypeModifiers(findMetatype(actor));

	return readable(current(), (set) => {
		set(current());
		const onItemChange = (item: Item) => {
			if (item.parent?.id === actor.id) set(current());
		};
		const hooks = ITEM_EVENTS.map((event) => ({ event, id: Hooks.on(event, onItemChange as never) }));
		return () => hooks.forEach(({ event, id }) => Hooks.off(event, id));
	});
}

/** Follows whether the stored attribute values still lack the metatype modifiers. */
export function pendingMetatypeModifiersStore(actor: Actor): Readable<boolean> {
	const stores = StoreManager.Instance as IStoreManager;
	return derived(
		[
			stores.GetFlagStore<boolean>(actor, FLAGS.ACTOR.IS_CHARACTER_CREATION, false),
			stores.GetFlagStore<boolean>(actor, FLAGS.ACTOR.METATYPE_MODIFIERS_APPLIED, false),
		],
		([inCreation, applied]) => inCreation && !applied
	);
}

/**
 * Attribute total for derived stats (pools, movement, reaction). Until attributes are locked it
 * includes the metatype modifier not yet baked into the value, so the sheet previews the result.
 */
export function attributeTotalStore(actor: Actor, attributeKey: keyof AttributeValues): Readable<number> {
	const stores = StoreManager.Instance as IStoreManager;
	return derived(
		[
			stores.GetSimpleStatROStore(actor, `attributes.${attributeKey}`),
			pendingMetatypeModifiersStore(actor),
			metatypeModifiersStore(actor),
		],
		([total, isPending, modifiers]) => total + (isPending ? modifiers[attributeKey] : 0)
	);
}
