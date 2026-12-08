import { FLAGS } from "../../constants/flags";
import { localize } from "../utilities";
import { findMetatype, isInCreation, naturalRatings, purchasedRating } from "./actorAttributes";
import {
	attributesBelowMinimum,
	mapAttributes,
	racialModifiers,
	type AttributeValues,
	type BuyableAttributeKey,
} from "./attributeRules";

/** Creation gate: every attribute must meet its minimum purchase. Warns on failure. */
export function requirePlayableAttributes(actor: Actor): boolean {
	const deficient = attributesBelowMinimum(
		mapAttributes((key) => purchasedRating(actor, key)),
		racialModifiers(findMetatype(actor))
	);
	if (deficient.length === 0) return true;

	warnAboutDeficientAttributes(deficient);
	return false;
}

/**
 * The only way out of character creation. Bakes racial modifiers into the attribute values
 * and clears the creation flag in one update, so the modifier can never be applied twice.
 */
export async function completeCharacterCreation(actor: Actor): Promise<boolean> {
	if (!isInCreation(actor) || !requirePlayableAttributes(actor)) return false;

	const completion = {
		...attributeValueUpdates(naturalRatings(actor)),
		[`flags.sr3e.${FLAGS.ACTOR.IS_CHARACTER_CREATION}`]: false,
	};
	await actor.update(completion as never, { render: false });
	return true;
}

export function attributeValueUpdates(values: AttributeValues): Record<string, number> {
	return Object.fromEntries(
		Object.entries(values).map(([key, value]) => [`system.attributes.${key}.value`, value])
	);
}

function warnAboutDeficientAttributes(deficient: BuyableAttributeKey[]): void {
	const names = deficient.map((key) => localize(CONFIG.SR3E.ATTRIBUTES[key])).join(", ");
	ui.notifications?.warn(localize(CONFIG.SR3E.MODAL.attributesbelowminimum).replace("{attributes}", names));
}
