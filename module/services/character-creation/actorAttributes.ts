import { get } from "svelte/store";
import { FLAGS } from "../../constants/flags";
import { StoreManager } from "../../utilities/StoreManager.svelte";
import type { IStoreManager } from "../../utilities/IStoreManager";
import { mapAttributes, racialModifier, type AttributeValues } from "./attributeRules";

const stores = (): IStoreManager => StoreManager.Instance as IStoreManager;

export function findMetatype(actor: Actor): Item | undefined {
	return actor.items.find((item: Item) => item.type === "metatype");
}

export function isInCreation(actor: Actor): boolean {
	return get(stores().GetFlagStore<boolean>(actor, FLAGS.ACTOR.IS_CHARACTER_CREATION, false));
}

export function purchasedRating(actor: Actor, attributeKey: string): number {
	return get(stores().GetRWStore<number>(actor, `attributes.${attributeKey}.value`)) ?? 0;
}

/**
 * Rating including the racial modifier. During creation the stored value holds only
 * purchased points; completing creation bakes the modifier into it.
 */
export function naturalRating(actor: Actor, attributeKey: string): number {
	const pendingModifier = isInCreation(actor) ? racialModifier(findMetatype(actor), attributeKey) : 0;
	return purchasedRating(actor, attributeKey) + pendingModifier;
}

export function naturalRatings(actor: Actor): AttributeValues {
	return mapAttributes((key) => naturalRating(actor, key));
}
