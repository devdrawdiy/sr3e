import { get, writable } from "svelte/store";

const MODULE_ID = "sr3e";
const QUICK_EDIT_ACCESS = "quickEditAccess";

export type QuickEditAccess = Record<string, boolean>;

/** Player access by user id. Kept in a world setting because players may edit flags on their own user. */
export const quickEditAccessStore = writable<QuickEditAccess>({});

export function registerQuickEditAccessSetting(onAccessChange: () => void): void {
	(game.settings as any).register(MODULE_ID, QUICK_EDIT_ACCESS, {
		scope: "world",
		config: false,
		type: Object,
		default: {},
		onChange: () => {
			loadAccess();
			onAccessChange();
		},
	});
	loadAccess();
}

export function canUseQuickEdit(user: { id: string | null; isGM: boolean } | null | undefined): boolean {
	if (!user) return false;
	return user.isGM || get(quickEditAccessStore)[user.id ?? ""] === true;
}

export async function setQuickEditAccess(userId: string, allowed: boolean): Promise<void> {
	// Updated up front so rapid toggles build on each other instead of on the last saved value.
	quickEditAccessStore.update((access) => ({ ...access, [userId]: allowed }));
	try {
		await (game.settings as any).set(MODULE_ID, QUICK_EDIT_ACCESS, get(quickEditAccessStore));
	} catch (error) {
		loadAccess();
		throw error;
	}
}

function loadAccess(): void {
	quickEditAccessStore.set({ ...(game.settings as any).get(MODULE_ID, QUICK_EDIT_ACCESS) });
}
