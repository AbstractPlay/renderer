import type { Glyph, Polymatrix } from "../schemas/schema.js";
import { resolvePolymatrixCell } from "./polymatrix.js";
import { internalHexLintelEdgesForCell } from "./polyhexGeometry.js";
import { hexLintelName, type HexOrientation } from "../renderers/isometric/lintels.js";
import type { CompassDirection } from "../boards/index.js";
import type { APRenderRep } from "../schemas/schema.js";
import type { PointyHexEdge } from "./polymatrix.js";

type Legend = NonNullable<APRenderRep["legend"]>;

export interface PolyformLintelCell {
    matrixX: number;
    matrixY: number;
    lintel: string;
    omitted: PointyHexEdge[];
    fill: Polymatrix[number][number];
}

export function polyformToHexLintels(
    matrix: Polymatrix,
    orientation: HexOrientation = "p",
): PolyformLintelCell[] {
    const out: PolyformLintelCell[] = [];
    for (let y = 0; y < matrix.length; y++) {
        const row = matrix[y];
        if (row === undefined) {
            continue;
        }
        for (let x = 0; x < row.length; x++) {
            if (row[x] === undefined || row[x] === null || row[x] === 0) {
                continue;
            }
            const omitted = internalHexLintelEdgesForCell(matrix, x, y);
            const omittedCompass = omitted as CompassDirection[];
            const lintel =
                omitted.length === 0
                    ? (orientation === "f" ? "hexf" : "hexp")
                    : hexLintelName(orientation, omittedCompass);
            out.push({ matrixX: x, matrixY: y, lintel, omitted, fill: row[x]! });
        }
    }
    return out;
}

function cellFillColour(
    val: Polymatrix[number][number],
    legend: Legend | undefined,
): number | undefined {
    const resolved = resolvePolymatrixCell(val, legend);
    if (resolved === undefined) {
        return undefined;
    }
    const fill = resolved.fill;
    return typeof fill === "number" ? fill : undefined;
}

function cellDecorTop(
    val: Polymatrix[number][number],
    legend: Legend | undefined,
): Glyph[] | undefined {
    const resolved = resolvePolymatrixCell(val, legend);
    if (resolved === undefined || resolved.glyphs.length === 0) {
        return undefined;
    }
    return resolved.glyphs;
}

export interface PolyformBoardIsoPiece {
    row: number;
    col: number;
    piece: string;
    colour?: number;
    top?: Glyph[];
}

/**
 * Expand a polymatrix into per-cell isometric hex lintel placements at board anchor.
 */
export function polyformToBoardPieces(
    matrix: Polymatrix,
    anchorRow: number,
    anchorCol: number,
    legend: Legend | undefined,
    orientation: HexOrientation = "p",
): PolyformBoardIsoPiece[] {
    const lintels = polyformToHexLintels(matrix, orientation);
    return lintels.map((cell) => {
        const nb = { row: anchorRow + cell.matrixY, col: anchorCol + cell.matrixX };
        const colour = cellFillColour(cell.fill, legend);
        const top = cellDecorTop(cell.fill, legend);
        const piece: PolyformBoardIsoPiece = {
            row: nb.row,
            col: nb.col,
            piece: cell.lintel,
        };
        if (colour !== undefined) {
            piece.colour = colour;
        }
        if (top !== undefined) {
            piece.top = top;
        }
        return piece;
    });
}