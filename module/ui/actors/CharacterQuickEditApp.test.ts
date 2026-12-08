// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CharacterQuickEditApp from "./CharacterQuickEditApp.svelte";

type Data = Record<string, any>;
type Listener = (...args: unknown[]) => void;

const listeners = new Map<number, { event: string; listener: Listener }>();
let nextId = 0;

const getProperty = (obj: unknown, path: string) => path.split(".").reduce<any>((acc, key) => acc?.[key], obj);
const keysAsLabels = new Proxy({}, { get: (_target, key) => key });

Object.assign(globalThis, {
	foundry: { utils: { getProperty } },
	game: { i18n: { localize: (key: string) => key } },
	CONFIG: { SR3E: new Proxy({}, { get: () => keysAsLabels }) },
	Hooks: {
		on: (event: string, listener: Listener) => {
			listeners.set(++nextId, { event, listener });
			return nextId;
		},
		off: (_event: string, id: number) => listeners.delete(id),
	},
});

function fakeDocument(documentName: string, data: Data): Data {
	const id = `d${++nextId}`;
	const doc: Data = { id, uuid: `${documentName}.${id}`, documentName, flags: { sr3e: {} }, ...data };
	doc.getFlag = (_scope: string, key: string) => doc.flags.sr3e[key];
	doc.update = vi.fn(async (updates: Data) => {
		for (const [path, value] of Object.entries(updates)) {
			const keys = path.split(".");
			const last = keys.pop()!;
			getProperty(doc, keys.join("."))[last] = value;
		}
		for (const { event, listener } of [...listeners.values()]) {
			if (event === `update${documentName}`) listener(doc, updates);
		}
	});
	return doc;
}

const stats = (keys: string[], value: number) => Object.fromEntries(keys.map((key) => [key, { value, mod: 0, spent: 0 }]));
const ATTRIBUTES = ["body", "quickness", "strength", "charisma", "intelligence", "willpower", "reaction", "magic", "essence", "initiative"];

function character() {
	const skill = fakeDocument("Item", {
		type: "skill",
		name: "Pistols",
		system: { skillType: "active", activeSkill: { value: 4, specializations: [{ name: "Predator", value: 6 }] } },
	});
	const actor = fakeDocument("Actor", {
		items: [skill],
		system: {
			attributes: { ...stats(ATTRIBUTES, 3), isBurnedOut: false },
			dicePools: stats(["combat", "astral", "hacking", "control", "spell"], 0),
			health: stats(["stun", "physical", "overflow", "penalty"], 0),
			karma: { goodKarma: 0, lifetimeKarma: 0, karmaPool: { value: 1, mod: 0 }, karmaPoolCeiling: 1 },
			profile: { age: 30, height: 180, weight: 80 },
			creation: {},
		},
	});
	return { actor, skill };
}

function field(label: string): HTMLInputElement {
	return screen.getByRole("heading", { name: label, level: 4 }).closest(".stat-card")!.querySelector("input")!;
}

async function enter(label: string, value: string) {
	const input = field(label);
	input.value = value;
	await fireEvent.change(input);
}

describe("CharacterQuickEditApp", () => {
	let actor: Data;
	let skill: Data;

	beforeEach(() => {
		({ actor, skill } = character());
		render(CharacterQuickEditApp, { props: { actor: actor as never } });
	});
	afterEach(cleanup);

	it("edits skill and specialization ratings", async () => {
		await enter("Pistols", "8");
		await enter("Predator", "9");
		expect(skill.system.activeSkill).toEqual({ value: 8, specializations: [{ name: "Predator", value: 9 }] });
	});

	it("toggles death and shows the resulting damage", async () => {
		expect(field("isAlive").checked).toBe(true);

		await fireEvent.click(field("isAlive"));
		expect(field("overflow").value).toBe("4");
		expect(field("isAlive").checked).toBe(false);

		await enter("body", "5");
		expect(field("isAlive").checked).toBe(true);
	});

	it("toggles burnout", async () => {
		await fireEvent.click(field("isBurnedOut"));
		expect(actor.system.attributes.isBurnedOut).toBe(true);
	});

	it("restores the stored value when a field is cleared, and clamps out-of-range input", async () => {
		await enter("strength", "");
		expect(field("strength").value).toBe("3");
		await enter("stun", "14");
		expect(field("stun").value).toBe("10");
		expect(actor.system.health.stun.value).toBe(10);
	});
});
