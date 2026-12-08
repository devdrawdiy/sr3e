import { mount } from "svelte";
import CharacterQuickEditApp from "../../ui/actors/CharacterQuickEditApp.svelte";
import CharacterActorSheet from "./CharacterSheet";
import { SR3EActorBase } from "./SR3EActorBase";

/**
 * Editor for a character's base values, selectable through Configure Sheet. Registered only
 * for GMs and players granted access on the Game Master's Screen: the choice is stored on
 * the actor and shared by everyone, and Foundry falls back to the default sheet on clients
 * where the chosen one is missing.
 */
export class CharacterQuickEditSheet extends SR3EActorBase {
	// Foundry persists sheet choices by class name, which minification would otherwise change per build.
	static override readonly name = "CharacterQuickEditSheet";

	/** This sheet has no roll composer or dice pools, so rolls need the full character sheet. */
	openForRoll(): void {
		const existing = Object.values((this.actor as any).apps).find((app) => app instanceof CharacterActorSheet);
		const sheet = existing ?? new CharacterActorSheet({ document: this.actor } as never);
		void (sheet as any).render({ force: true });
	}

	get title() {
		return `${localize(CONFIG.SR3E.GMSCREEN.quickedit)}: ${this.actor.name}`;
	}

	static get DEFAULT_OPTIONS() {
		return {
			...super.DEFAULT_OPTIONS,
			id: "sr3e-quick-edit-{id}",
			classes: ["sr3e", "sheet", "staticlayout", "quick-edit"],
			position: { width: "auto" as unknown as number, height: "auto" as unknown as number },
			window: { resizable: false },
			tag: "form",
		};
	}

	protected _replaceHTML(_result: unknown, windowContent: HTMLElement, _options: DeepPartial<RenderOptions>): void {
		this._unmountAllApps();
		this.apps.push(mount(CharacterQuickEditApp, { target: windowContent, props: { actor: this.actor } }));
	}

	protected _tearDown(options: DeepPartial<RenderOptions>): void {
		this._unmountAllApps();
		super._tearDown(options);
	}

	async _onDrop(event: DragEvent): Promise<boolean> {
		event.preventDefault();
		event.stopPropagation();
		return false;
	}
}
