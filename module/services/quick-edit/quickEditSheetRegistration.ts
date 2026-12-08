import { configkeys, typekeys } from "../../../types/configuration-keys";
import { CharacterQuickEditSheet } from "../../sheets/actors/CharacterQuickEditSheet";
import { canUseQuickEdit } from "./quickEditAccess";

const SHEET_ID = `${configkeys.sr3e}.${CharacterQuickEditSheet.name}`;

/** Offers the quick edit sheet on this client only if the current user may use it. */
export function syncQuickEditRegistration(): void {
	const sheetConfig = foundry.applications.apps.DocumentSheetConfig as any;
	const types = [typekeys.character];

	if (canUseQuickEdit(game.user as any)) {
		sheetConfig.registerSheet(Actor, configkeys.sr3e, CharacterQuickEditSheet, {
			types,
			label: CONFIG.SR3E.GMSCREEN.quickedit,
			canBeDefault: false,
		});
	} else {
		sheetConfig.unregisterSheet(Actor, configkeys.sr3e, CharacterQuickEditSheet, { types });
	}
}

/** Applies an access change to the running client, swapping any sheet it affects. */
export function onQuickEditAccessChange(): void {
	const isRegistered = SHEET_ID in ((CONFIG.Actor as any).sheetClasses[typekeys.character] ?? {});
	if (isRegistered === canUseQuickEdit(game.user as any)) return;

	syncQuickEditRegistration();
	for (const actor of game.actors as any) {
		if (actor.flags?.core?.sheetClass === SHEET_ID) void actor._onSheetChange();
	}
}
