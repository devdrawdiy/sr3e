type RatedStat = { value?: number; mod?: number };

/** The rating every roll and dice pool uses: natural value plus the active effect total. */
export function augmentedRating(actor: { system?: unknown } | null | undefined, attributeKey: string, missing = 0): number {
	const attributes = (actor?.system as { attributes?: Record<string, RatedStat> } | undefined)?.attributes;
	const stat = attributes?.[attributeKey];
	return Number(stat?.value ?? missing) + Number(stat?.mod ?? 0);
}
