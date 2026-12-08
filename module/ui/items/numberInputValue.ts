export type NumberInputRules = { min?: number; max?: number; integer?: boolean };

/** The number a field should commit, or null when the text is not a number. */
export function numberInputValue(raw: string, { min = -Infinity, max = Infinity, integer = false }: NumberInputRules = {}): number | null {
	const parsed = parseFloat(raw);
	if (Number.isNaN(parsed)) return null;
	return Math.min(max, Math.max(min, integer ? Math.round(parsed) : parsed));
}
