// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => Object.assign(globalThis, { Item: class {}, Actor: class {} }));
vi.mock("../common-components/PackeryGrid.svelte", async () => import("../common-components/SheetCard.svelte"));
vi.mock("../../services/character-creation/CharacterCreationService", () => ({
	CharacterCreationService: {
		Instance: () => ({
			getMetatypes: () => [{ name: "Human", foundryitemid: "human", priority: "E" }],
			getMagics: () => [
				{ name: "Unawakened", foundryitemid: "D-foundryItemId", priority: "D" },
				{ name: "Mage", foundryitemid: "mage", priority: "A" },
			],
		}),
	},
}));

import CharacterCreationDialog from "./CharacterCreationDialog.svelte";

const skill = (id: string, name: string, skillType: string) => ({
	id,
	name,
	type: "skill",
	system: { skillType, [`${skillType}Skill`]: { linkedAttribute: "quickness" } },
});
const LIMITS = { strength: 6, quickness: 6, body: 6, charisma: 6, intelligence: 6, willpower: 6 };
const WORLD_ITEMS = [
	skill("pistols", "Pistols", "active"),
	skill("stealth", "Stealth", "active"),
	skill("sorcery", "Sorcery", "active"),
	skill("history", "History", "knowledge"),
	skill("english", "English", "language"),
	{ id: "human", name: "Human", type: "metatype", system: { attributeLimits: LIMITS } },
	{ id: "mage", name: "Mage", type: "magic", system: { archetype: "magician", magicianType: "fullmage" } },
];

let saved: { enabled: boolean; skillIds: string[] };
const onSubmit = vi.fn();
const toggle = (name: string) => screen.getByRole("checkbox", { name }) as HTMLInputElement;
const click = (name: string) => fireEvent.click(toggle(name));
const choose = (element: HTMLElement, value: string) => fireEvent.change(element, { target: { value } });
/** Priority, attributes, active, knowledge and language each have one, in that order. */
const randomize = (index: number) => fireEvent.click(screen.getAllByRole("button", { name: /Randomize/ })[index]!);
const rollAttributes = () => randomize(1);

async function submittedRatings(): Promise<Record<string, number>> {
	await fireEvent.click(screen.getByRole("button", { name: /Create Character/ }));
	const selections = onSubmit.mock.lastCall![0].skillSelections ?? [];
	return Object.fromEntries(selections.map((s: { skillItemId: string; rating: number }) => [s.skillItemId, s.rating]));
}

async function openDialog(magicId = "D-foundryItemId"): Promise<void> {
	cleanup();
	render(CharacterCreationDialog, { actorName: "Razor", config: {} as never, onSubmit, onCancel: vi.fn() });
	const [metatype, magic] = screen.getAllByRole("combobox");
	await choose(metatype!, "human");
	await choose(magic!, magicId);
	await click("Free Priorities");
	for (const label of ["Attribute Points", "Skill Points", "Resources"]) {
		await choose(screen.getByRole("combobox", { name: label }), "B");
	}
	await click("Extended Randomization");
	await rollAttributes();
}

describe("CharacterCreationDialog skill choices", () => {
	beforeEach(async () => {
		saved = { enabled: false, skillIds: [] };
		onSubmit.mockClear();
		vi.stubGlobal("CONFIG", { SR3E: { SKILL: { sorcery: "Sorcery", conjuring: "Conjuring" }, ATTRIBUTES: {} } });
		vi.stubGlobal("game", {
			items: {
				get: (id: string) => WORLD_ITEMS.find((item) => item.id === id),
				filter: (predicate: (item: unknown) => boolean) => WORLD_ITEMS.filter(predicate),
			},
			i18n: { localize: (key: string) => key },
			settings: { get: () => saved, set: async (_scope: string, _key: string, value: typeof saved) => (saved = value) },
		});
		await openDialog();
	});
	afterEach(cleanup);

	it("keeps choices and zeroes values when attributes are rolled again", async () => {
		for (const name of ["Pistols", "History", "English"]) await click(name);
		for (const card of [2, 3, 4]) await randomize(card);
		const rolled = await submittedRatings();
		expect(Object.values(rolled).every((rating) => rating > 0)).toBe(true);

		await rollAttributes();
		expect(toggle("Stealth").checked).toBe(false);
		expect(await submittedRatings()).toEqual({ pistols: 0, history: 0, english: 0 });
	});

	it("switches every available skill in one category on and off", async () => {
		await click("All Active Skills");
		expect(await submittedRatings()).toEqual({ pistols: 0, stealth: 0 });
		expect(toggle("All Active Skills").checked).toBe(true);

		await click("Pistols");
		expect(toggle("All Active Skills").checked).toBe(false);
		await click("Pistols");
		await click("All Active Skills");
		expect(await submittedRatings()).toEqual({});
	});

	it("keeps a magician's own choice about Sorcery when attributes are rolled again", async () => {
		await openDialog("mage");
		expect(toggle("Sorcery").checked).toBe(true);
		await click("Sorcery");
		await rollAttributes();
		expect(toggle("Sorcery").checked).toBe(false);
	});

	it("starts the next character from the remembered choices", async () => {
		await click("Pistols");
		await click("Remember Skill Choices");
		await click("History");
		await vi.waitFor(() => expect(saved).toEqual({ enabled: true, skillIds: ["pistols", "history"] }));

		await openDialog();
		expect(toggle("Remember Skill Choices").checked).toBe(true);
		expect(await submittedRatings()).toEqual({ pistols: 0, history: 0 });
	});

	it("starts empty when choices are not remembered", async () => {
		await click("Pistols");
		await openDialog();
		expect(await submittedRatings()).toEqual({});
	});

	it("forgets saved choices when remembering is switched off", async () => {
		await click("Pistols");
		await click("Remember Skill Choices");
		await click("Remember Skill Choices");
		await vi.waitFor(() => expect(saved).toEqual({ enabled: false, skillIds: [] }));
		expect(toggle("Pistols").checked).toBe(true);
	});
});
