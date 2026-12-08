import { FLAGS } from "../../constants/flags";
import { attributePools, movementRates, reactionRating } from "../attributes/derivedStats";
import { augmentedRating } from "../attributes/augmentedRating";
import { findMetatype } from "../character-creation/actorAttributes";
import { metatypeModifiers } from "../character-creation/attributeRules";

export type ActorUpdates = Record<string, number>;

/**
 * Writes a base attribute together with the stats derived from it. The character sheet
 * only recalculates those while it is open, so a lone attribute write would leave them stale.
 */
export function attributeUpdates(actor: Actor, editedKey: string, value: number): ActorUpdates {
	const total = totalsAfterEdit(actor, editedKey, value);
	const quickness = total("quickness");
	const intelligence = total("intelligence");
	const metatype = findMetatype(actor);
	const pools = attributePools({
		intelligence,
		quickness,
		willpower: total("willpower"),
		charisma: total("charisma"),
		magic: total("magic"),
	});

	return {
		[`system.attributes.${editedKey}.value`]: value,
		"system.attributes.reaction.value": reactionRating(intelligence, quickness),
		...valueUpdates("dicePools", pools),
		...(metatype ? valueUpdates("movement", movementRates(quickness, metatype)) : {}),
	};
}

function totalsAfterEdit(actor: Actor, editedKey: string, value: number): (key: string) => number {
	const attributes = (actor.system as unknown as { attributes: Record<string, { value: number }> }).attributes;
	const change = value - Number(attributes[editedKey]?.value ?? 0);
	const hasFlag = (flag: string) => Boolean((actor as any).getFlag("sr3e", flag));
	const isPending = hasFlag(FLAGS.ACTOR.IS_CHARACTER_CREATION) && !hasFlag(FLAGS.ACTOR.METATYPE_MODIFIERS_APPLIED);
	const pendingModifiers: Record<string, number> = isPending ? metatypeModifiers(findMetatype(actor)) : {};

	return (key) => augmentedRating(actor, key) + (pendingModifiers[key] ?? 0) + (key === editedKey ? change : 0);
}

function valueUpdates(group: string, values: Record<string, number>): ActorUpdates {
	return Object.fromEntries(Object.entries(values).map(([key, value]) => [`system.${group}.${key}.value`, value]));
}
