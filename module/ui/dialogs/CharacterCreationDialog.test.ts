// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Foundry base classes the component tree extends at import time.
vi.hoisted(() => Object.assign(globalThis, { Item: class {}, Actor: class {} }));
vi.mock("../common-components/PackeryGrid.svelte", async () => import("../common-components/SheetCard.svelte"));
vi.mock("../../services/character-creation/CharacterCreationService", () => ({
	CharacterCreationService: {
		Instance: () => ({
			getMetatypes: () => [{ name: "Human", foundryitemid: "human", priority: "E" }],
			getMagics: () => [{ name: "Unawakened", foundryitemid: "D-foundryItemId", priority: "D" }],
		}),
	},
}));

import CharacterCreationDialog from "./CharacterCreationDialog.svelte";

const onSubmit = vi.fn();
const select = (label: string) => screen.getByRole("combobox", { name: label }) as HTMLSelectElement;
const custom = (label: string) => screen.getByRole("spinbutton", { name: `Custom ${label}` }) as HTMLInputElement;
const option = (label: string, priority: string) =>
	Array.from(select(label).options).find((candidate) => candidate.value === priority)!;
const choose = (element: HTMLElement, value: string) => fireEvent.change(element, { target: { value } });
const toggleFree = () => fireEvent.click(screen.getByRole("checkbox", { name: "Free Priorities" }));
const createButton = () => screen.getByRole("button", { name: /Create Character/ }) as HTMLButtonElement;

async function chooseMetatypeAndMagic(): Promise<void> {
	const [metatype, magic] = screen.getAllByRole("combobox");
	await choose(metatype!, "human");
	await choose(magic!, "D-foundryItemId");
}

describe("CharacterCreationDialog priorities", () => {
	beforeEach(async () => {
		onSubmit.mockClear();
		vi.stubGlobal("CONFIG", { SR3E: { SKILL: {} } });
		vi.stubGlobal("game", {
			items: { get: () => undefined, filter: () => [] },
			i18n: { localize: (key: string) => key },
			settings: { get: () => ({ enabled: false, skillIds: [] }) },
		});
		render(CharacterCreationDialog, { actorName: "Razor", config: {} as never, onSubmit, onCancel: vi.fn() });
		await chooseMetatypeAndMagic();
	});
	afterEach(cleanup);

	it("allows each priority once and no custom amounts by default", async () => {
		await choose(select("Attribute Points"), "A");
		expect(option("Skill Points", "A").disabled).toBe(true);
		expect(option("Skill Points", "B").disabled).toBe(false);
		expect(screen.queryAllByRole("spinbutton")).toHaveLength(0);
	});

	it("submits the same priority for everything when priorities are free", async () => {
		await toggleFree();
		expect(option("Skill Points", "A").disabled).toBe(false);
		for (const label of ["Attribute Points", "Skill Points", "Resources"]) await choose(select(label), "A");
		await fireEvent.click(createButton());
		expect(onSubmit).toHaveBeenCalledWith(
			expect.objectContaining({ attributePoints: 30, skillPoints: 50, startingNuyen: 1000000 }),
		);
	});

	it("submits custom amounts without needing a priority", async () => {
		await toggleFree();
		expect(createButton().disabled).toBe(true);
		await choose(custom("Attribute Points"), "42");
		await choose(custom("Skill Points"), "60");
		await choose(custom("Resources"), "0");
		expect(select("Resources").disabled).toBe(true);
		await fireEvent.click(createButton());
		expect(onSubmit).toHaveBeenCalledWith(
			expect.objectContaining({ attributePoints: 42, skillPoints: 60, startingNuyen: 0 }),
		);
	});

	it("falls back to the priority when a custom amount is cleared", async () => {
		await toggleFree();
		await choose(select("Skill Points"), "C");
		await choose(custom("Skill Points"), "60");
		await choose(custom("Skill Points"), "");
		expect(select("Skill Points").disabled).toBe(false);
		expect(select("Skill Points").value).toBe("C");
	});

	it("raises custom attribute points to what the attribute minimums cost", async () => {
		await toggleFree();
		await choose(custom("Attribute Points"), "2");
		expect(custom("Attribute Points").value).toBe("6");
	});

	it("drops repeats and custom amounts when switched back to standard priorities", async () => {
		await toggleFree();
		await choose(select("Attribute Points"), "A");
		await choose(select("Skill Points"), "A");
		await choose(custom("Resources"), "123");
		await toggleFree();
		expect(select("Attribute Points").value).toBe("A");
		expect(select("Skill Points").value).toBe("");
		expect(select("Resources").value).toBe("");
		expect(createButton().disabled).toBe(true);
	});
});
