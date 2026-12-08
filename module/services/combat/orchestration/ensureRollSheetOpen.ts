type SheetLike = { rendered?: boolean; render?: (force: boolean) => void; openForRoll?: () => void };

/**
 * Opens a sheet that can host the roll composer. Sheets without one implement
 * `openForRoll` to open a suitable sheet instead of themselves.
 */
export function ensureRollSheetOpen(actor: unknown): void {
    const sheet = (actor as { sheet?: SheetLike }).sheet;
    if (sheet?.openForRoll) sheet.openForRoll();
    else if (sheet && !sheet.rendered) sheet.render?.(true);
}
