/** A character dies once overflow damage exceeds their augmented Body. */
export function isDead(overflow: number, augmentedBody: number): boolean {
	return overflow > augmentedBody;
}

export function lethalOverflow(augmentedBody: number): number {
	return Math.max(0, augmentedBody) + 1;
}
