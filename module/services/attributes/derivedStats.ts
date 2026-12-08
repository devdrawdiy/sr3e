/** Pure formulas for the stats Foundry stores but the rules derive from attribute totals. */

export type PoolAttributes = { intelligence: number; willpower: number; quickness: number; charisma: number; magic: number };

const DEFAULT_RUNNING_FACTOR = 3;

export function reactionRating(intelligence: number, quickness: number): number {
	return Math.floor((intelligence + quickness) * 0.5);
}

export function attributePools({ intelligence, willpower, quickness, charisma, magic }: PoolAttributes) {
	return {
		combat: Math.floor((intelligence + quickness + willpower) * 0.5),
		astral: Math.floor((intelligence + charisma + willpower) * 0.5),
		spell: Math.floor((intelligence + magic + willpower) / 3),
	};
}

export function movementRates(quickness: number, metatype: { system?: unknown }) {
	const system = metatype.system as { movement?: { factor?: number } } | undefined;
	return {
		walking: quickness,
		running: Math.floor(quickness * (system?.movement?.factor ?? DEFAULT_RUNNING_FACTOR)),
	};
}
