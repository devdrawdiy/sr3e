import { loadRememberedSkillTicks, saveRememberedSkillTicks } from "./rememberedSkillTicks";

/** Which skills are switched on in character creation. Independent of rolled ratings, so a re-roll keeps them. */
export class SkillTicks {
	#ticked = $state.raw<ReadonlySet<string>>(new Set());
	#isRemembered = $state(false);

	constructor() {
		const { enabled, skillIds } = loadRememberedSkillTicks();
		this.#isRemembered = enabled;
		this.#ticked = new Set(skillIds);
	}

	get isRemembered(): boolean {
		return this.#isRemembered;
	}

	has(skillId: string): boolean {
		return this.#ticked.has(skillId);
	}

	/** The player's own choice: saved when choices are remembered. */
	choose(skillIds: string[], on: boolean): void {
		this.#assign(skillIds, on);
		if (this.#isRemembered) this.#save();
	}

	/** Follows from the selected magic tradition, so it is not saved as a choice. */
	applyMagicAccess({ granted, denied }: { granted: string[]; denied: string[] }): void {
		this.#assign(granted, true);
		this.#assign(denied, false);
	}

	remember(enabled: boolean): void {
		this.#isRemembered = enabled;
		this.#save();
	}

	#assign(skillIds: string[], on: boolean): void {
		const next = new Set(this.#ticked);
		for (const id of skillIds) {
			if (on) next.add(id);
			else next.delete(id);
		}
		this.#ticked = next;
	}

	#save(): void {
		void saveRememberedSkillTicks({
			enabled: this.#isRemembered,
			skillIds: this.#isRemembered ? [...this.#ticked] : [],
		});
	}
}
