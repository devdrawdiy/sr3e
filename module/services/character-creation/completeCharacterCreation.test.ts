import { beforeEach, describe, expect, it, vi } from "vitest";
import { AttributeSpendingService } from "./AttributeSpendingService";
import { get } from "svelte/store";
import { goblinizedAttributes } from "../metatype/goblinizedAttributes";
import { naturalRating } from "./actorAttributes";
import { attributeTotalStore } from "./attributeStores";
import { completeCharacterCreation, lockAttributes } from "./completeCharacterCreation";
import { BUYABLE_ATTRIBUTES } from "./attributeRules";

const warn = vi.fn();
const getProperty = (obj: unknown, path: string): unknown =>
	path.split(".").reduce<unknown>((acc, key) => (acc as Record<string, unknown> | undefined)?.[key], obj);

Object.assign(globalThis, {
	Hooks: { on: vi.fn(), off: vi.fn() },
	foundry: { utils: { getProperty } },
	game: { i18n: { localize: (key: string) => key } },
	ui: { notifications: { warn } },
	CONFIG: {
		SR3E: {
			ATTRIBUTES: Object.fromEntries(BUYABLE_ATTRIBUTES.map((key) => [key, key])),
			MODAL: { attributesbelowminimum: "Too low: {attributes}" },
		},
	},
});

const TROLL_LIMITS = { strength: 10, quickness: 5, body: 11, charisma: 4, intelligence: 4, willpower: 6 };
const PURCHASED = { strength: 1, quickness: 2, body: 1, charisma: 3, intelligence: 3, willpower: 1 };
let nextId = 0;

function troll(purchased: Partial<typeof PURCHASED> = {}, flags: Record<string, unknown> = {}, points = 5) {
	const actorFlags: Record<string, unknown> = { isCharacterCreation: true, attributeAssignmentLocked: true, ...flags };
	const values = { ...PURCHASED, ...purchased };
	return {
		uuid: `Actor.${nextId++}`,
		items: [{ type: "metatype", system: { attributeLimits: TROLL_LIMITS } }],
		system: {
			attributes: Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value, mod: 2 }])),
			creation: { attributePoints: points },
		},
		getFlag: (_scope: string, key: string) => actorFlags[key],
		update: vi.fn().mockResolvedValue(undefined),
	};
}

beforeEach(() => warn.mockClear());

describe("lockAttributes", () => {
	it("applies metatype modifiers, locks and opens the Intelligence pools in a single update", async () => {
		const actor = troll({ intelligence: 5 }, { attributeAssignmentLocked: false });

		expect(await lockAttributes(actor as never)).toBe(true);
		expect(actor.update).toHaveBeenCalledTimes(1);
		expect(actor.update.mock.calls[0]![0]).toEqual({
			"system.attributes.strength.value": 5,
			"system.attributes.quickness.value": 1,
			"system.attributes.body.value": 6,
			"system.attributes.charisma.value": 1,
			"system.attributes.intelligence.value": 3,
			"system.attributes.willpower.value": 1,
			"system.creation.knowledgePoints": 15,
			"system.creation.languagePoints": 4,
			"flags.sr3e.metatypeModifiersApplied": true,
			"flags.sr3e.attributeAssignmentLocked": true,
		});
	});

	it("refuses while an attribute is below its minimum", async () => {
		const actor = troll({ body: 0 }, { attributeAssignmentLocked: false });

		expect(await lockAttributes(actor as never)).toBe(false);
		expect(actor.update).not.toHaveBeenCalled();
	});
});

describe("completeCharacterCreation", () => {
	it("bakes metatype modifiers (not effect modifiers) and leaves creation in a single update", async () => {
		const actor = troll();

		expect(await completeCharacterCreation(actor as never)).toBe(true);
		expect(actor.update).toHaveBeenCalledTimes(1);
		expect(actor.update.mock.calls[0]![0]).toEqual({
			"system.attributes.strength.value": 5,
			"system.attributes.quickness.value": 1,
			"system.attributes.body.value": 6,
			"system.attributes.charisma.value": 1,
			"system.attributes.intelligence.value": 1,
			"system.attributes.willpower.value": 1,
			"flags.sr3e.metatypeModifiersApplied": true,
			"flags.sr3e.isCharacterCreation": false,
		});
	});

	it("only leaves creation when the modifiers were applied at the attribute lock", async () => {
		const actor = troll({ charisma: 1 }, { metatypeModifiersApplied: true });

		expect(await completeCharacterCreation(actor as never)).toBe(true);
		expect(actor.update.mock.calls[0]![0]).toEqual({ "flags.sr3e.isCharacterCreation": false });
	});

	it("refuses, names the attributes at 0 or below, and leaves locked attributes locked", async () => {
		const actor = troll({ body: 0, charisma: 2, willpower: 0 });

		expect(await completeCharacterCreation(actor as never)).toBe(false);
		expect(warn).toHaveBeenCalledWith("Too low: body, charisma, willpower");
		expect(actor.update).not.toHaveBeenCalled();
	});

	it("never applies modifiers to an already completed character", async () => {
		const actor = troll({}, { isCharacterCreation: false });

		expect(await completeCharacterCreation(actor as never)).toBe(false);
		expect(actor.update).not.toHaveBeenCalled();
		expect(naturalRating(actor as never, "charisma")).toBe(3);
	});
});

describe("goblinizedAttributes", () => {
	const metatype = { type: "metatype", system: { attributeLimits: TROLL_LIMITS } } as never;

	it("adds metatype modifiers to a finished character, never below 1", () => {
		const actor = troll({ body: 3, charisma: 2, intelligence: 5 }, { isCharacterCreation: false });

		expect(goblinizedAttributes(actor as never, metatype)).toEqual({
			strength: 5, quickness: 1, body: 8, charisma: 1, intelligence: 3, willpower: 1,
		});
	});

	it("adds metatype modifiers during creation once attributes are locked with them applied", () => {
		const actor = troll({ body: 3, charisma: 2 }, { metatypeModifiersApplied: true });

		expect(goblinizedAttributes(actor as never, metatype)).toMatchObject({ body: 8, charisma: 1 });
	});

	it("leaves the modifier pending during creation, raising only locked attributes", () => {
		const purchased = { ...PURCHASED, charisma: 1 };

		expect(goblinizedAttributes(troll(purchased, { attributeAssignmentLocked: false }) as never, metatype)).toEqual(purchased);
		expect(goblinizedAttributes(troll(purchased) as never, metatype)).toEqual({ ...purchased, charisma: 3 });
	});
});

describe("attributeTotalStore", () => {
	it("includes the metatype modifier only while it is pending", () => {
		expect(get(attributeTotalStore(troll() as never, "strength"))).toBe(1 + 2 + 4);
		expect(get(attributeTotalStore(troll({}, { metatypeModifiersApplied: true }) as never, "strength"))).toBe(1 + 2);
		expect(get(attributeTotalStore(troll({}, { isCharacterCreation: false }) as never, "strength"))).toBe(1 + 2);
	});
});

describe("AttributeSpendingService", () => {
	const service = AttributeSpendingService.Instance();

	it("allows only increases at 0, whatever the metatype modifier", () => {
		const actor = troll({ charisma: 0, body: 0 });

		for (const key of ["charisma", "body"]) {
			expect(service.canDecreaseAttribute(actor as never, key)).toBe(false);
			expect(service.canIncreaseAttribute(actor as never, key)).toBe(true);
		}
	});

	it("stops at the metatype limit, counting the modifier", () => {
		const actor = troll({ body: 6, charisma: 5 });

		expect(service.canIncreaseAttribute(actor as never, "body")).toBe(false);
		expect(service.canIncreaseAttribute(actor as never, "charisma")).toBe(true);
	});
});
