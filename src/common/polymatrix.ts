import type {
    APRenderRep,
    Glyph,
    Polymatrix,
    PolymatrixHex,
    PolymatrixHexCell,
    PolymatrixCellGlyph,
} from "../schemas/schema.js";
import { isDominoTileRef, piecesAreaLegendKey } from "./dominoHand.js";
import { isPolymatrixHex, isPolymatrixSquare, polymatrixHexHasCellGlyphs } from "./polymatrixHex.js";

export type PolymatrixLegendLatticeInput = Pick<APRenderRep, "board">;

type Legend = NonNullable<APRenderRep["legend"]>;
import type { ColourResolvable } from "../index.js";

export type PolyLattice = "square" | "hex";

export function isPolymatrixCellEmpty(val: Polymatrix[number][number] | undefined): boolean {
    return val === undefined || val === null || val === 0;
}

export function isPolymatrixHexCell(val: unknown): val is PolymatrixHexCell {
    return typeof val === "object" && val !== null && "fill" in val;
}

/** True when any occupied cell declares a per-cell overlay (PUNCT-style decorations, etc.). */
export function polymatrixHasCellGlyphs(matrix: Polymatrix | PolymatrixHex): boolean {
    if (isPolymatrixHex(matrix)) {
        return polymatrixHexHasCellGlyphs(matrix);
    }
    for (const row of matrix) {
        if (row === undefined) {
            continue;
        }
        for (const val of row) {
            if (isPolymatrixHexCell(val) && val.glyph !== undefined) {
                return true;
            }
        }
    }
    return false;
}

export interface ResolvedPolymatrixCell {
    fill: ColourResolvable;
    glyphs: Glyph[];
}

export function resolvePolymatrixCellGlyphs(
    glyph: PolymatrixCellGlyph | undefined,
    legend: Legend | undefined,
): Glyph[] {
    if (glyph === undefined) {
        return [];
    }
    if (typeof glyph === "string") {
        if (legend === undefined || !(glyph in legend)) {
            throw new Error(`Polymatrix cell references missing legend key "${glyph}".`);
        }
        const entry = legend[glyph];
        if (Array.isArray(entry)) {
            return entry as Glyph[];
        }
        if (typeof entry === "object" && entry !== null) {
            return [entry as Glyph];
        }
        throw new Error(`Legend key "${glyph}" is not a glyph entry.`);
    }
    if (Array.isArray(glyph)) {
        return glyph;
    }
    return [glyph];
}

export function resolvePolymatrixCell(
    val: Polymatrix[number][number],
    legend: Legend | undefined,
): ResolvedPolymatrixCell | undefined {
    if (isPolymatrixCellEmpty(val)) {
        return undefined;
    }
    if (isPolymatrixHexCell(val)) {
        return {
            fill: val.fill,
            glyphs: resolvePolymatrixCellGlyphs(val.glyph, legend),
        };
    }
    return { fill: val as ColourResolvable, glyphs: [] };
}

/**
 * Lattice for legend / staging polymatrix icons. Uses `board.style` when present;
 * otherwise square (e.g. `board: null` inline glyphs without a style hint).
 */
/**
 * True when a `pieces` area lists legend keys that are square or axial polymatrix matrices
 * (PÜNCT stash, polyomino renderer samples), not sheet-glyph stacks on a hex board (Sleepers hand).
 */
export function piecesAreasUsePolymatrixIcons(rep: APRenderRep | undefined): boolean {
    if (rep?.legend === undefined || rep.areas === undefined) {
        return false;
    }
    for (const area of rep.areas) {
        if (area.type !== "pieces") {
            continue;
        }
        for (const p of area.pieces) {
            if (isDominoTileRef(p)) {
                continue;
            }
            const key = piecesAreaLegendKey(p);
            const entry = rep.legend[key];
            if (entry !== undefined && (isPolymatrixSquare(entry) || isPolymatrixHex(entry))) {
                return true;
            }
        }
    }
    return false;
}

export function resolvePolymatrixLegendLattice(rep: PolymatrixLegendLatticeInput | undefined): PolyLattice {
    if (rep === undefined) {
        return "square";
    }
    const board = rep.board;
    if (board !== null && board !== undefined && "style" in board && board.style !== undefined) {
        return polymatrixLattice(board.style);
    }
    return "square";
}

export function polymatrixLattice(style: string | undefined): PolyLattice {
    if (style === undefined) {
        return "square";
    }
    if (style.startsWith("squares") || style === "vertex" || style.startsWith("heightmap-squares")) {
        return "square";
    }
    if (
        style.startsWith("hex-") ||
        style === "conical-hex" ||
        style === "conical-hex-narrow" ||
        style === "pyramid-hex"
    ) {
        return "hex";
    }
    return "square";
}

export interface PolymatrixOccupied {
    x: number;
    y: number;
    cell: ResolvedPolymatrixCell;
}

export function polymatrixOccupied(matrix: Polymatrix, legend: Legend | undefined): PolymatrixOccupied[] {
    const out: PolymatrixOccupied[] = [];
    for (let y = 0; y < matrix.length; y++) {
        const row = matrix[y];
        if (row === undefined) {
            continue;
        }
        for (let x = 0; x < row.length; x++) {
            const cell = resolvePolymatrixCell(row[x], legend);
            if (cell !== undefined) {
                out.push({ x, y, cell });
            }
        }
    }
    return out;
}

