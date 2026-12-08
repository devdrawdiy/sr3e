import { describe, expect, it } from "vitest";
import { attributeUpdates } from "./attributeUpdates";
import { damageUpdates, lifeUpdates } from "./healthUpdates";

const stat = (value: number, mod = 0) => ({ value, mod });

function character({ flags = {}, health = {} }: Record<string, Record<string, unknown>> = {}): Actor {
	return {
		items: [{ type: "metatype", system: { movement: { factor: 4 }, attributeLimits: { quickness: 4 } } }],
		getFlag: (_scope: string, key: string) => flags[key],
		system: {
			attributes: {
				body: stat(4, 2),
				quickness: stat(4, 1),
				intelligence: stat(5),
				willpower: stat(3),
				charisma: stat(2),
				magic: stat(6),
			},
			health: { stun: stat(0), physical: stat(0), overflow: stat(0), ...health },
		},
	} as unknown as Actor;
}

describe("attributeUpdates", () => {
	it("recalculates every stat derived from the edited attribute, counting active effects", () => {
		expect(attributeUpdates(character(), "quickness", 6)).toEqual({
			"system.attributes.quickness.value": 6,
			"system.attributes.reaction.value": 6,
			"system.dicePools.combat.value": 7,
			"system.dicePools.astral.value": 5,
			"system.dicePools.spell.value": 4,
			"system.movement.walking.value": 7,
			"system.movement.running.value": 28,
		});
	});

	it("includes the pending metatype modifier during creation", () => {
		const updates = attributeUpdates(character({ flags: { isCharacterCreation: true } }), "quickness", 6);
		expect(updates["system.attributes.quickness.value"]).toBe(6);
		expect(updates["system.movement.walking.value"]).toBe(5);
	});

	it("leaves out a metatype modifier that was already applied at the attribute lock", () => {
		const flags = { isCharacterCreation: true, metatypeModifiersApplied: true };
		const updates = attributeUpdates(character({ flags }), "quickness", 6);
		expect(updates["system.movement.walking.value"]).toBe(7);
	});
});

describe("health updates", () => {
	const dead = { stun: stat(10), physical: stat(10), overflow: stat(7) };

	it("kills by pushing overflow past augmented Body and filling both tracks", () => {
		expect(lifeUpdates(character(), false)).toEqual({
			"system.health.stun.value": 10,
			"system.health.physical.value": 10,
			"system.health.overflow.value": 7,
			"system.health.penalty.value": 4,
		});
	});

	it("revives by clearing overflow", () => {
		expect(lifeUpdates(character({ health: dead }), true)["system.health.overflow.value"]).toBe(0);
	});

	it("clears overflow when a track is healed below full", () => {
		const updates = damageUpdates(character({ health: dead }), { physical: 4 });
		expect(updates).toMatchObject({ "system.health.physical.value": 4, "system.health.overflow.value": 0 });
	});
});
