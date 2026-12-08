import { FLAGS } from "../../constants/flags";
import { hasPendingRacialModifiers, purchasedRating } from "../character-creation/actorAttributes";
import {
	MINIMUM_NATURAL_RATING,
	mapAttributes,
	minimumPurchase,
	racialModifier,
	type AttributeValues,
} from "../character-creation/attributeRules";

/**
 * Attribute values after a human turns into the given metatype; no attribute ends below 1.
 * While the modifier is still pending it is not added here; only locked attributes, which the player
 * can no longer correct, are raised to meet the floor.
 */
export function goblinizedAttributes(actor: Actor, metatype: Item): AttributeValues {
	if (!hasPendingRacialModifiers(actor)) {
		return mapAttributes((key) => Math.max(MINIMUM_NATURAL_RATING, purchasedRating(actor, key) + racialModifier(metatype, key)));
	}
	if (!actor.getFlag("sr3e" as never, FLAGS.ACTOR.ATTRIBUTE_ASSIGNMENT_LOCKED as never)) {
		return mapAttributes((key) => purchasedRating(actor, key));
	}
	return mapAttributes((key) => Math.max(minimumPurchase(racialModifier(metatype, key)), purchasedRating(actor, key)));
}
