import { describe, expect, it } from "vitest";
import { randomizeAttributes } from "./AttributeRandomizerService";
import { attributesBelowMinimum, mapAttributes } from "./attributeRules";

const troll = { strength: 4, quickness: -1, body: 5, charisma: -2, intelligence: -2, willpower: 0 };

function sum(values: Record<string, number>): number {
	return Object.values(values).reduce((total, value) => total + value, 0);
}

describe("randomizeAttributes", () => {
	it("spends the entire pool when headroom is available", () => {
		expect(sum(randomizeAttributes(24, troll))).toBe(24);
	});

	it("caps every purchase and stops early when the pool exceeds total headroom", () => {
		expect(randomizeAttributes(100, troll)).toEqual(mapAttributes(() => 6));
	});

	it.each([0, 0.5, 0.999])("is always valid, even on the smallest pool (rng %d)", (roll) => {
		const purchased = randomizeAttributes(18, troll, () => roll);

		expect(sum(purchased)).toBe(18);
		expect(attributesBelowMinimum(purchased, troll)).toEqual([]);
	});
});
