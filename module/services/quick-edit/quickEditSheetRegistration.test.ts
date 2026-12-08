import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../sheets/actors/CharacterQuickEditSheet", () => ({ CharacterQuickEditSheet: { name: "CharacterQuickEditSheet" } }));

import { quickEditAccessStore } from "./quickEditAccess";
import { onQuickEditAccessChange } from "./quickEditSheetRegistration";

const SHEET_ID = "sr3e.CharacterQuickEditSheet";

describe("onQuickEditAccessChange", () => {
	const registerSheet = vi.fn();
	const unregisterSheet = vi.fn();
	const makeActor = (sheetClass?: string) => ({ flags: { core: { sheetClass } }, _onSheetChange: vi.fn() });
	let quickEdit: ReturnType<typeof makeActor>;
	let normal: ReturnType<typeof makeActor>;

	function setClient(registered: boolean): void {
		(globalThis as any).CONFIG = {
			SR3E: { GMSCREEN: { quickedit: "q" } },
			Actor: { sheetClasses: { character: registered ? { [SHEET_ID]: {} } : {} } },
		};
	}

	beforeEach(() => {
		vi.clearAllMocks();
		quickEdit = makeActor(SHEET_ID);
		normal = makeActor();
		vi.stubGlobal("foundry", { applications: { apps: { DocumentSheetConfig: { registerSheet, unregisterSheet } } } });
		vi.stubGlobal("Actor", class {});
		vi.stubGlobal("game", { user: { id: "p1", isGM: false }, actors: [quickEdit, normal] });
	});

	it("registers the sheet and swaps only affected actors when access is granted", () => {
		setClient(false);
		quickEditAccessStore.set({ p1: true });
		onQuickEditAccessChange();
		expect(registerSheet).toHaveBeenCalledOnce();
		expect(quickEdit._onSheetChange).toHaveBeenCalledOnce();
		expect(normal._onSheetChange).not.toHaveBeenCalled();
	});

	it("unregisters the sheet when access is revoked", () => {
		setClient(true);
		quickEditAccessStore.set({ p1: false });
		onQuickEditAccessChange();
		expect(unregisterSheet).toHaveBeenCalledOnce();
		expect(quickEdit._onSheetChange).toHaveBeenCalledOnce();
	});

	it("does nothing when another player's access changed", () => {
		setClient(false);
		quickEditAccessStore.set({ p2: true });
		onQuickEditAccessChange();
		expect(registerSheet).not.toHaveBeenCalled();
		expect(unregisterSheet).not.toHaveBeenCalled();
		expect(quickEdit._onSheetChange).not.toHaveBeenCalled();
	});
});
