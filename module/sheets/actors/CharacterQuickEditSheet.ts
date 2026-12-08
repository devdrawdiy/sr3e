import { mount } from "svelte";
import CharacterQuickEditApp from "../../ui/actors/CharacterQuickEditApp.svelte";
import { SR3EActorBase } from "./SR3EActorBase";

/**
 * GM-only editor for a character's base values. Deliberately not registered as an actor
 * sheet, so players can never select it; the Game Master's Screen opens it directly.
 */
export class CharacterQuickEditSheet extends SR3EActorBase {
	static open(actor: Actor): void {
		if (!(game.user as any)?.isGM) return;
		const existing = Object.values((actor as any).apps).find((app) => app instanceof CharacterQuickEditSheet);
		if (existing) {
			(existing as any).bringToFront();
			return;
		}
		void (new CharacterQuickEditSheet({ document: actor } as never) as any).render({ force: true });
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
			sheetConfig: false,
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
