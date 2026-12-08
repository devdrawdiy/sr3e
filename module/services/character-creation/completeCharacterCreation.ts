import { FLAGS } from "../../constants/flags";
import { localize } from "../utilities";
import { findMetatype, hasPendingMetatypeModifiers, isInCreation, naturalRatings, purchasedRating } from "./actorAttributes";
import {
	attributesBelowMinimum,
	mapAttributes,
	metatypeModifiers,
	type AttributeValues,
	type BuyableAttributeKey,
} from "./attributeRules";

/** Creation gate: every attribute must meet its minimum purchase. Warns on failure. */
export function requirePlayableAttributes(actor: Actor): boolean {
	// Once the modifiers are applied the purchases have already passed this gate.
	if (!hasPendingMetatypeModifiers(actor)) return true;

	const deficient = attributesBelowMinimum(
		mapAttributes((key) => purchasedRating(actor, key)),
		metatypeModifiers(findMetatype(actor))
	);
	if (deficient.length === 0) return true;

	warnAboutDeficientAttributes(deficient);
	return false;
}

/**
 * Ends attribute assignment: bakes metatype modifiers into the attribute values and opens the
 * Intelligence-based skill pools, in one update so the modifier can never be applied twice.
 */
export async function lockAttributes(actor: Actor): Promise<boolean> {
	if (!isInCreation(actor) || !requirePlayableAttributes(actor)) return false;

	const natural = naturalRatings(actor);
	const lock = {
		...appliedModifierUpdates(natural),
		[`flags.sr3e.${FLAGS.ACTOR.ATTRIBUTE_ASSIGNMENT_LOCKED}`]: true,
		"system.creation.knowledgePoints": natural.intelligence * 5,
		"system.creation.languagePoints": Math.floor(natural.intelligence * 1.5),
	};
	await actor.update(lock as never, { render: false });
	return true;
}

/**
 * The only way out of character creation. Also bakes in the metatype modifiers if creation is
 * finished before attributes were locked.
 */
export async function completeCharacterCreation(actor: Actor): Promise<boolean> {
	if (!isInCreation(actor) || !requirePlayableAttributes(actor)) return false;

	const completion = {
		...(hasPendingMetatypeModifiers(actor) ? appliedModifierUpdates(naturalRatings(actor)) : {}),
		[`flags.sr3e.${FLAGS.ACTOR.IS_CHARACTER_CREATION}`]: false,
	};
	await actor.update(completion as never, { render: false });
	return true;
}

function appliedModifierUpdates(natural: AttributeValues): Record<string, unknown> {
	return {
		...attributeValueUpdates(natural),
		[`flags.sr3e.${FLAGS.ACTOR.METATYPE_MODIFIERS_APPLIED}`]: true,
	};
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
