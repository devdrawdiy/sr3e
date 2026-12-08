/**
 * Pure allocation algorithm for randomizing attribute points during character creation.
 * Takes plain data in, returns plain data out — no Actor, store, or Foundry API dependency.
 */

import {
	BUYABLE_ATTRIBUTES,
	HUMAN_ATTRIBUTE_LIMIT,
	isBelowMinimum,
	mapAttributes,
	type AttributeValues,
	type BuyableAttributeKey,
} from "./attributeRules";

/**
 * Randomly distributes totalPoints across the six buyable attributes, one point at a time.
 * Every attribute is brought up to its minimum purchase first, so the roll is always valid.
 * Returns purchased points, excluding the metatype modifier.
 *
 * Purchases cap at the human limit for every metatype, since purchase + (limit - 6) <= limit.
 *
 * @param randomSource - Injectable RNG in [0, 1); defaults to Math.random.
 */
export function randomizeAttributes(
	totalPoints: number,
	modifiers: AttributeValues,
	randomSource: () => number = Math.random
): AttributeValues {
	const values = mapAttributes(() => 0);

	for (let remaining = totalPoints; remaining > 0; remaining--) {
		const eligible = eligibleAttributes(values, modifiers);
		if (eligible.length === 0) break;
		values[eligible[Math.floor(randomSource() * eligible.length)]!]++;
	}

	return values;
}

function eligibleAttributes(values: AttributeValues, modifiers: AttributeValues): BuyableAttributeKey[] {
	const belowLimit = BUYABLE_ATTRIBUTES.filter((key) => values[key] < HUMAN_ATTRIBUTE_LIMIT);
	const belowMinimum = belowLimit.filter((key) => isBelowMinimum(values[key], modifiers[key]));
	return belowMinimum.length > 0 ? belowMinimum : belowLimit;
}
