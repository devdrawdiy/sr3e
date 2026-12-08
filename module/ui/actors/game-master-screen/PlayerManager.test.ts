// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { quickEditAccessStore } from "../../../services/quick-edit/quickEditAccess";
import PlayerManager from "./PlayerManager.svelte";

describe("PlayerManager", () => {
	const set = vi.fn(async () => undefined);

	beforeEach(() => {
		set.mockClear();
		quickEditAccessStore.set({ p2: true });
		vi.stubGlobal("CONFIG", {
			SR3E: {
				GMSCREEN: { player: "Player", quickedit: "Quick Edit", noplayers: "No players" },
				ACTOR_TYPES: { character: "Character" },
			},
		});
		vi.stubGlobal("game", {
			i18n: { localize: (key: string) => key },
			settings: { set },
			users: [
				{ id: "gm", name: "Gamemaster", isGM: true },
				{ id: "p1", name: "Ann", isGM: false, character: { name: "Razor" } },
				{ id: "p2", name: "Bo", isGM: false },
			],
		});
	});

	afterEach(cleanup);

	it("lists players with their current access and leaves out GMs", () => {
		render(PlayerManager);
		expect(screen.queryByText("Gamemaster")).toBeNull();
		const switches = screen.getAllByRole("checkbox") as HTMLInputElement[];
		expect(switches.map((input) => input.checked)).toEqual([false, true]);
	});

	it("saves access for the toggled player only", async () => {
		render(PlayerManager);
		await fireEvent.click(screen.getAllByRole("checkbox")[0]!);
		expect(set).toHaveBeenCalledWith("sr3e", "quickEditAccess", { p1: true, p2: true });
	});
});
