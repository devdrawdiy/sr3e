import { PRIORITY_TABLES } from "../../../types/character-creation";

export type PointCategory = keyof typeof PRIORITY_TABLES;

/** A priority letter, or a custom amount that takes precedence over it. */
export interface PointChoice {
	priority: string;
	override: number | null;
}

export const emptyPointChoice = (): PointChoice => ({ priority: "", override: null });

/** The points a choice is worth, or undefined while nothing has been chosen. */
export function pointsFor(category: PointCategory, { priority, override }: PointChoice): number | undefined {
	return override ?? PRIORITY_TABLES[category].find((entry) => entry.priority === priority)?.points;
}

/** Blanks every priority already used earlier in the list, so each letter remains at most once. */
export function withoutRepeats(priorities: string[]): string[] {
	return priorities.map((priority, index) => (priorities.indexOf(priority) === index ? priority : ""));
}
