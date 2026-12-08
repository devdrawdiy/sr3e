import { get } from "svelte/store";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { canUseQuickEdit, quickEditAccessStore, registerQuickEditAccessSetting, setQuickEditAccess } from "./quickEditAccess";

const player = { id: "p1", isGM: false };

describe("quickEditAccess", () => {
	let saved: Record<string, boolean>;
	let config: any;
	let set: ReturnType<typeof vi.fn>;
	const onAccessChange = vi.fn();

	beforeEach(() => {
		saved = {};
		onAccessChange.mockClear();
		set = vi.fn(async (_scope, _key, value) => {
			saved = value;
			config.onChange(value);
		});
		(globalThis as any).game = {
			settings: { register: (_scope: string, _key: string, data: unknown) => (config = data), get: () => saved, set },
		};
		registerQuickEditAccessSetting(onAccessChange);
	});

	it("is a world setting, so players cannot grant themselves access", () => {
		expect(config.scope).toBe("world");
	});

	it("always allows GMs, and denies players and missing users by default", () => {
		expect(canUseQuickEdit({ id: "gm", isGM: true })).toBe(true);
		expect(canUseQuickEdit(player)).toBe(false);
		expect(canUseQuickEdit(null)).toBe(false);
	});

	it("grants and revokes access for one player only", async () => {
		await setQuickEditAccess("p1", true);
		expect(canUseQuickEdit(player)).toBe(true);
		expect(canUseQuickEdit({ id: "p2", isGM: false })).toBe(false);
		expect(onAccessChange).toHaveBeenCalledOnce();

		await setQuickEditAccess("p1", false);
		expect(canUseQuickEdit(player)).toBe(false);
	});

	it("keeps both changes when two players are toggled before the first save returns", async () => {
		await Promise.all([setQuickEditAccess("p1", true), setQuickEditAccess("p2", true)]);
		expect(saved).toEqual({ p1: true, p2: true });
	});

	it("restores the saved value when saving fails", async () => {
		set.mockRejectedValueOnce(new Error("denied"));
		await expect(setQuickEditAccess("p1", true)).rejects.toThrow("denied");
		expect(get(quickEditAccessStore)).toEqual({});
	});
});
