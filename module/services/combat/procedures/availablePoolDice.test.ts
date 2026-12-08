import { describe, expect, it } from "vitest";
import { availablePoolDice } from "./availablePoolDice";
import { buildDicePoolSetup } from "./simpleSetups";

const actorWithCombatPool = (combat: Record<string, number>) => ({ system: { dicePools: { combat } }, items: {} });

describe("availablePoolDice", () => {
    it("adds active effects and subtracts spent dice", () => {
        expect(availablePoolDice(actorWithCombatPool({ value: 7, mod: 2, spent: 3 }), "combat")).toBe(6);
    });

    it("never drops below zero", () => {
        expect(availablePoolDice(actorWithCombatPool({ value: 4, mod: -2, spent: 4 }), "combat")).toBe(0);
    });

    it("has no dice for an unknown pool", () => {
        expect(availablePoolDice(actorWithCombatPool({ value: 4 }), "spell")).toBe(0);
    });
});

describe("buildDicePoolSetup", () => {
    it("rolls only the unspent dice", () => {
        const setup = buildDicePoolSetup(actorWithCombatPool({ value: 7, mod: 2, spent: 3 }), "combat", "Combat Pool");
        expect(setup.rollState.dice).toBe(6);
    });
});
