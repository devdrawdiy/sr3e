type DicePool = { value?: number; mod?: number; spent?: number };

/** Unspent dice in a pool: base value plus the active effect total, minus dice already spent. */
export function availablePoolDice(actor: { system?: unknown } | null | undefined, poolKey: string): number {
    const pools = (actor?.system as { dicePools?: Record<string, DicePool> } | undefined)?.dicePools;
    const pool = pools?.[poolKey];
    return Math.max(0, Number(pool?.value ?? 0) + Number(pool?.mod ?? 0) - Number(pool?.spent ?? 0));
}
