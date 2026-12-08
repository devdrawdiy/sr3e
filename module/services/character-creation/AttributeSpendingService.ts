/**
 * Service for handling attribute point spending during character creation.
 * Validates spending against metatype limits and available points.
 * Reads from stores (not actor.system): document.update() is async, so actor.system may be stale.
 */

import { get, type Writable } from "svelte/store";
import type { IStoreManager } from "../../utilities/IStoreManager";
import { StoreManager } from "../../utilities/StoreManager.svelte";
import { findMetatype, purchasedRating } from "./actorAttributes";
import { metatypeLimit, metatypeModifier } from "./attributeRules";

const DERIVED_ATTRIBUTES: readonly string[] = ["reaction", "essence"];

export class AttributeSpendingService {
	static #instance: AttributeSpendingService | null = null;
	#storeManager: IStoreManager;

	private constructor() {
		this.#storeManager = StoreManager.Instance as IStoreManager;
	}

	static Instance(): AttributeSpendingService {
		if (!this.#instance) this.#instance = new AttributeSpendingService();
		return this.#instance;
	}

	canIncreaseAttribute(actor: Actor, attributeKey: string): boolean {
		if (DERIVED_ATTRIBUTES.includes(attributeKey)) return false;
		if ((get(this.#pointsStore(actor)) ?? 0) <= 0) return false;

		const metatype = findMetatype(actor);
		const rating = purchasedRating(actor, attributeKey) + metatypeModifier(metatype, attributeKey);
		return rating < metatypeLimit(metatype, attributeKey);
	}

	canDecreaseAttribute(actor: Actor, attributeKey: string): boolean {
		return !DERIVED_ATTRIBUTES.includes(attributeKey) && purchasedRating(actor, attributeKey) > 0;
	}

	increaseAttribute(actor: Actor, attributeKey: string): void {
		this.#movePoints(actor, attributeKey, 1);
	}

	decreaseAttribute(actor: Actor, attributeKey: string): void {
		this.#movePoints(actor, attributeKey, -1);
	}

	#movePoints(actor: Actor, attributeKey: string, amount: number): void {
		if (DERIVED_ATTRIBUTES.includes(attributeKey)) return;

		const attributeStore = this.#storeManager.GetRWStore<number>(actor, `attributes.${attributeKey}.value`);
		const pointsStore = this.#pointsStore(actor);
		attributeStore.set((get(attributeStore) ?? 0) + amount);
		pointsStore.set((get(pointsStore) ?? 0) - amount);
	}

	#pointsStore(actor: Actor): Writable<number> {
		return this.#storeManager.GetRWStore<number>(actor, "creation.attributePoints");
	}
}
