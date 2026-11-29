/** Per-area size dial: `1` = renderer default; `2` doubles slot pitch and piece scale. */
export function areaLayoutScale(area: { scale?: number }): number {
    const s = area.scale;
    if (s === undefined || !Number.isFinite(s) || s <= 0) {
        return 1;
    }
    return s;
}

/** How many piece columns fit / are requested for a `pieces` area (counts slots, not pixels). */
export function piecesAreaColumnCount(
    boxWidthPx: number,
    baseCellsize: number,
    dial: number,
    fixedPieceWidth?: number,
): number {
    const slotPx = baseCellsize * dial;
    const autoCols = Math.max(1, Math.floor(boxWidthPx / slotPx));
    if (fixedPieceWidth === undefined) {
        return autoCols;
    }
    return fixedPieceWidth;
}