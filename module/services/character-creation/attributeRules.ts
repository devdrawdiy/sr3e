/**
 * Pure metatype attribute rules. A metatype stores only its attribute limits;
 * the metatype modifier is always derived as the distance from the human limit.
 */

export const BUYABLE_ATTRIBUTES = ["strength", "quickness", "body", "charisma", "intelligence", "willpower"] as const;

export type BuyableAttributeKey = (typeof BUYABLE_ATTRIBUTES)[number];

export type AttributeValues = Record<BuyableAttributeKey, number>;

export const HUMAN_ATTRIBUTE_LIMIT = 6;

export const MINIMUM_NATURAL_RATING = 1;

type MetatypeLike = { system?: unknown } | null | undefined;

export function mapAttributes(valueFor: (key: BuyableAttributeKey) => number): AttributeValues {
	return Object.fromEntries(BUYABLE_ATTRIBUTES.map((key) => [key, valueFor(key)])) as AttributeValues;
}

export function metatypeLimit(metatype: MetatypeLike, attributeKey: string): number {
	const system = metatype?.system as { attributeLimits?: Record<string, number> } | undefined;
	return system?.attributeLimits?.[attributeKey] ?? HUMAN_ATTRIBUTE_LIMIT;
}

export function metatypeModifier(metatype: MetatypeLike, attributeKey: string): number {
	return metatypeLimit(metatype, attributeKey) - HUMAN_ATTRIBUTE_LIMIT;
}

export function metatypeModifiers(metatype: MetatypeLike): AttributeValues {
	return mapAttributes((key) => metatypeModifier(metatype, key));
}

export function applyModifiers(purchased: AttributeValues, modifiers: AttributeValues): AttributeValues {
	return mapAttributes((key) => purchased[key] + modifiers[key]);
}

/** At least 1 point must be bought in every attribute, more if a negative modifier would leave it below 1. */
export function minimumPurchase(modifier: number): number {
	return MINIMUM_NATURAL_RATING + Math.max(0, -modifier);
}

export function isBelowMinimum(purchased: number, modifier: number): boolean {
	return purchased < minimumPurchase(modifier);
}

export function attributesBelowMinimum(purchased: AttributeValues, modifiers: AttributeValues): BuyableAttributeKey[] {
	return BUYABLE_ATTRIBUTES.filter((key) => isBelowMinimum(purchased[key], modifiers[key]));
}
