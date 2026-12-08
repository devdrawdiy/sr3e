const MODULE_ID = "sr3e";
const REMEMBERED_SKILL_TICKS = "rememberedSkillTicks";

export interface RememberedSkillTicks {
	enabled: boolean;
	skillIds: string[];
}

let lastSave: Promise<unknown> = Promise.resolve();

/** User scope, because skill ids belong to one world and each player has their own choices. */
export function registerRememberedSkillTicksSetting(): void {
	(game.settings as any).register(MODULE_ID, REMEMBERED_SKILL_TICKS, {
		scope: "user",
		config: false,
		type: Object,
		default: { enabled: false, skillIds: [] },
	});
}

export function loadRememberedSkillTicks(): RememberedSkillTicks {
	return (game.settings as any).get(MODULE_ID, REMEMBERED_SKILL_TICKS);
}

/** Saves run one at a time: overlapping first saves would each create their own setting document. */
export function saveRememberedSkillTicks(remembered: RememberedSkillTicks): Promise<unknown> {
	const save = () => (game.settings as any).set(MODULE_ID, REMEMBERED_SKILL_TICKS, remembered);
	lastSave = lastSave.then(save, save);
	return lastSave;
}
