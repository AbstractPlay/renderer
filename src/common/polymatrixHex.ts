import { Grid, Hex, Orientation, defineHex, type HexOffset } from "honeycomb-grid";
import type { APRenderRep, Polymatrix, PolymatrixHex, PolymatrixHexCellTriple } from "../schemas/schema.js";
import type { IPoint } from "../grids/_base.js";
import {
    resolvePolymatrixCell,
    type ResolvedPolymatrixCell,
} from "./polymatrix.js";
import {
    chainExteriorSegmentsToPathD,
    polyhexSharedEdgeOnA,
    polymatrixCellExteriorEdgeIndices,
    polymatrixExteriorSegmentsFromPolygons,
    POLYHEX_ICON_STROKE_PAD,
} from "./polyhexGeometry.js";

type Legend = NonNullable<APRenderRep["legend"]>;

export type PolymatrixMatrix = Polymatrix | PolymatrixHex;

/** Square row/column polymatrix (first row is not a length-3 axial triple). */
export function isPolymatrixSquare(matrix: unknown): matrix is Polymatrix {
    if (!Array.isArray(matrix) || matrix.length === 0) {
        return false;
    }
    const first = matrix[0];
    if (!Array.isArray(first)) {
        return false;
    }
    if (first.length === 3 && typeof first[0] === "number" && !Array.isArray(first[0])) {
        return false;
    }
    return true;
}

/** Flat list of axial `[q, r, desc]` triples. */
export function isPolymatrixHex(matrix: unknown): matrix is PolymatrixHex {
    if (!Array.isArray(matrix) || matrix.length === 0) {
        return false;
    }
    const first = matrix[0];
    if (!Array.isArray(first) || first.length !== 3) {
        return false;
    }
    return typeof first[0] === "number" && typeof first[1] === "number" && !Array.isArray(first[0]);
}

export function renderUsesFlatHexPolys(options: APRenderRep["options"]): boolean {
    return options !== undefined && options.includes("hex-poly-flat");
}

const defaultHexOffset: HexOffset = -1;

/** `hex-of-hex` / `hex-of-cir` board hex geometry uses half the renderer `cellsize` (see `hexOfHex` board builder). */
export function polymatrixHexPlayfieldCellSize(boardStyle: string, rendererCellsize: number): number {
    if (boardStyle === "hex-of-hex" || boardStyle === "hex-of-cir") {
        return rendererCellsize / 2;
    }
    return rendererCellsize;
}

/** Honeycomb orientation for `hex-of-hex` playfield clusters (pointy; legend uses `hex-poly-flat`). */
export function polymatrixHexPlayfieldFlat(boardStyle: string, options?: APRenderRep["options"]): boolean {
    if (boardStyle === "hex-of-hex" || boardStyle === "hex-of-cir") {
        return false;
    }
    return renderUsesFlatHexPolys(options);
}

export function polymatrixHexLayoutBoxFromGeometries(
    geoms: PolymatrixHexCellGeometry[],
    strokePad: number = POLYHEX_ICON_STROKE_PAD,
): { minX: number; minY: number; width: number; height: number } {
    const pad = strokePad;
    if (geoms.length === 0) {
        return { minX: -pad, minY: -pad, width: pad * 2, height: pad * 2 };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const { pts } of geoms) {
        for (const p of pts) {
            minX = Math.min(minX, p.x);
            minY = Math.min(minY, p.y);
            maxX = Math.max(maxX, p.x);
            maxY = Math.max(maxY, p.y);
        }
    }
    return {
        minX: minX - pad,
        minY: minY - pad,
        width: maxX - minX + pad * 2,
        height: maxY - minY + pad * 2,
    };
}

export function polymatrixHexChainedExteriorPathsFromGeometries(
    cells: PolymatrixHex,
    geoms: PolymatrixHexCellGeometry[],
    minX: number,
    minY: number,
    edgeEpsilon: number = 0,
    exteriorAt?: (q: number, r: number) => number[],
): string[] {
    const polygonMap = polygonMapFromGeometries(geoms);
    const edgesForCell =
        exteriorAt ??
        ((q: number, r: number): number[] =>
            polymatrixCellExteriorEdgeIndices(polygonMap, q, r, edgeEpsilon));
    const segments = polymatrixExteriorSegmentsFromPolygons(polygonMap, edgesForCell);
    return chainExteriorSegmentsToPathD(segments, minX, minY);
}

export function polymatrixHexHoneycomb(
    cells: PolymatrixHex,
    cellSize: number,
    flat: boolean,
    hexOffset: HexOffset = defaultHexOffset,
): { grid: Grid<Hex>; hexClass: ReturnType<typeof defineHex> } {
    const orientation = flat ? Orientation.FLAT : Orientation.POINTY;
    const hexClass = defineHex({
        orientation,
        offset: hexOffset,
        dimensions: cellSize,
    });
    const coords = cells.map(([q, r]) => ({ q, r }));
    const grid = new Grid(hexClass, coords);
    return { grid, hexClass };
}

export interface PolymatrixHexOccupied {
    q: number;
    r: number;
    desc: PolymatrixHexCellTriple[2];
    cell: ResolvedPolymatrixCell;
}

export function polymatrixHexOccupied(cells: PolymatrixHex, legend: Legend | undefined): PolymatrixHexOccupied[] {
    const out: PolymatrixHexOccupied[] = [];
    for (const triple of cells) {
        const [q, r, desc] = triple;
        const resolved = resolvePolymatrixCell(desc as Polymatrix[number][number], legend);
        if (resolved === undefined) {
            continue;
        }
        out.push({ q, r, desc, cell: resolved });
    }
    return out;
}

/** Axial coords of the polymatrixHex origin (minimum `q`, then minimum `r`). */
export function polymatrixHexOriginCell(cells: PolymatrixHex): { q: number; r: number } {
    let minQ = Infinity;
    let minR = Infinity;
    for (const triple of cells) {
        const q = triple[0];
        const r = triple[1];
        if (q < minQ || (q === minQ && r < minR)) {
            minQ = q;
            minR = r;
        }
    }
    if (!Number.isFinite(minQ)) {
        return { q: 0, r: 0 };
    }
    return { q: minQ, r: minR };
}

export function polymatrixHexOccupiedSet(cells: PolymatrixHex): Set<string> {
    const set = new Set<string>();
    for (const [q, r] of cells) {
        set.add(`${q},${r}`);
    }
    return set;
}

export function polymatrixHexHasCellGlyphs(cells: PolymatrixHex): boolean {
    for (const triple of cells) {
        const desc = triple[2];
        if (typeof desc === "object" && desc !== null && "glyph" in desc && desc.glyph !== undefined) {
            return true;
        }
    }
    return false;
}

export interface PolymatrixHexCellGeometry {
    q: number;
    r: number;
    pts: IPoint[];
    cx: number;
    cy: number;
}

export function polymatrixHexCellGeometries(
    cells: PolymatrixHex,
    cellSize: number,
    flat: boolean,
    hexOffset: HexOffset = defaultHexOffset,
): PolymatrixHexCellGeometry[] {
    const { grid } = polymatrixHexHoneycomb(cells, cellSize, flat, hexOffset);
    const out: PolymatrixHexCellGeometry[] = [];
    for (const [q, r] of cells) {
        const hex = grid.getHex({ q, r }) as Hex | undefined;
        if (hex === undefined) {
            continue;
        }
        const pts = hex.corners.map((c) => ({ x: c.x, y: c.y }));
        out.push({ q, r, pts, cx: hex.x, cy: hex.y });
    }
    return out;
}

export function polymatrixHexLayoutBox(
    cells: PolymatrixHex,
    cellSize: number,
    flat: boolean,
    hexOffset: HexOffset = defaultHexOffset,
    strokePad: number = POLYHEX_ICON_STROKE_PAD,
): { minX: number; minY: number; width: number; height: number } {
    const geoms = polymatrixHexCellGeometries(cells, cellSize, flat, hexOffset);
    const pad = strokePad;
    if (geoms.length === 0) {
        return { minX: -pad, minY: -pad, width: cellSize + pad * 2, height: cellSize + pad * 2 };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const { pts } of geoms) {
        for (const p of pts) {
            minX = Math.min(minX, p.x);
            minY = Math.min(minY, p.y);
            maxX = Math.max(maxX, p.x);
            maxY = Math.max(maxY, p.y);
        }
    }
    return {
        minX: minX - pad,
        minY: minY - pad,
        width: maxX - minX + pad * 2,
        height: maxY - minY + pad * 2,
    };
}

export function polymatrixHexExteriorStrokeWidth(
    cells: PolymatrixHex,
    layoutBox: { width: number; height: number },
    cellSize: number,
    baseStrokeWidth: number,
): number {
    const span = Math.max(layoutBox.width, layoutBox.height);
    const denom = cellSize * Math.sqrt(cells.length);
    if (denom <= 0) {
        return baseStrokeWidth;
    }
    return baseStrokeWidth * (span / denom);
}

function polygonMapFromGeometries(geoms: PolymatrixHexCellGeometry[]): Map<string, IPoint[]> {
    const map = new Map<string, IPoint[]>();
    for (const g of geoms) {
        map.set(`${g.q},${g.r}`, g.pts);
    }
    return map;
}

export function polymatrixHexExteriorSegments(
    cells: PolymatrixHex,
    cellSize: number,
    flat: boolean,
    hexOffset: HexOffset = defaultHexOffset,
): { a: IPoint; b: IPoint }[] {
    const geoms = polymatrixHexCellGeometries(cells, cellSize, flat, hexOffset);
    const polygonMap = polygonMapFromGeometries(geoms);
    const exteriorAt = (q: number, r: number): number[] => polymatrixCellExteriorEdgeIndices(polygonMap, q, r);
    return polymatrixExteriorSegmentsFromPolygons(polygonMap, exteriorAt);
}

export function polymatrixHexChainedExteriorPaths(
    cells: PolymatrixHex,
    cellSize: number,
    flat: boolean,
    minX: number,
    minY: number,
    hexOffset: HexOffset = defaultHexOffset,
): string[] {
    const segments = polymatrixHexExteriorSegments(cells, cellSize, flat, hexOffset);
    return chainExteriorSegmentsToPathD(segments, minX, minY);
}

/** True when every occupied hex shares a geometric edge with another (one polyhex component). */
export function isPolymatrixHexConnected(cells: PolymatrixHex): boolean {
    if (cells.length <= 1) {
        return true;
    }
    const geoms = polymatrixHexCellGeometries(cells, 50, false);
    if (geoms.length !== cells.length) {
        return false;
    }
    for (let i = 0; i < geoms.length; i++) {
        const self = geoms[i]!;
        let adjacent = false;
        for (let j = 0; j < geoms.length; j++) {
            if (i === j) {
                continue;
            }
            if (polyhexSharedEdgeOnA(self.pts, geoms[j]!.pts) !== undefined) {
                adjacent = true;
                break;
            }
        }
        if (!adjacent) {
            return false;
        }
    }
    return true;
}