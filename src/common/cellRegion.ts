import { IPoint, Poly } from "../grids/index.js";
import { boundaryLoopsFromCellPolys } from "./cellRegionBoundary.js";
import { polyToTurfRing, unionPolyFeatures } from "./polys.js";
import type { Feature, MultiPolygon, Polygon } from "@turf/helpers";

export interface RowCol {
    readonly row: number;
    readonly col: number;
}

export interface CellRegionResult {
    /** Outer rings and holes (SVG polygon with evenodd). */
    rings: IPoint[][];
    /** Outer boundaries only (for stroking). */
    outlineRings: IPoint[][];
}

const rowColKey = (row: number, col: number): string => `${row},${col}`;

function ringToPoints(ring: [number, number][]): IPoint[] {
    const closed = ring.length > 1
        && ring[0]![0] === ring[ring.length - 1]![0]
        && ring[0]![1] === ring[ring.length - 1]![1];
    const pts = closed ? ring.slice(0, -1) : ring;
    return pts.map(([x, y]) => ({ x, y }));
}

function asPolygonCoords(coords: Polygon["coordinates"]): [number, number][][] {
    return coords as [number, number][][];
}

function ringsFromUnionFeature(union: Feature<Polygon | MultiPolygon>): CellRegionResult {
    const geom = union.geometry;
    if (geom.type === "MultiPolygon") {
        if (geom.coordinates.length !== 1) {
            throw new Error("Cells are not contiguous.");
        }
        return ringsFromPolygonCoords(asPolygonCoords(geom.coordinates[0]!));
    }
    return ringsFromPolygonCoords(asPolygonCoords(geom.coordinates));
}

function ringsFromPolygonCoords(polygonCoords: [number, number][][]): CellRegionResult {
    const rings = polygonCoords.map(ringToPoints);
    const outline = rings[0];
    if (outline === undefined) {
        throw new Error("Union produced an empty cell region.");
    }
    return { rings, outlineRings: [outline] };
}

/**
 * Union playfield cells into one region. Throws if indices are invalid, duplicated, or not contiguous.
 */
export function resolveCellRegion(
    cells: RowCol[],
    polys: (Poly | null)[][],
): CellRegionResult {
    if (cells.length === 0) {
        throw new Error("At least one cell is required.");
    }

    const seen = new Set<string>();
    const cellPolys: Poly[] = [];
    for (const { row, col } of cells) {
        const key = rowColKey(row, col);
        if (seen.has(key)) {
            throw new Error(`Duplicate cell in region: row ${row}, column ${col}.`);
        }
        seen.add(key);
        const rowPolys = polys[row];
        if (rowPolys === undefined) {
            throw new Error(`Could not find row ${row} on the board.`);
        }
        const poly = rowPolys[col];
        if (poly === undefined || poly === null) {
            throw new Error(`Could not find polygon for row ${row}, column ${col}.`);
        }
        cellPolys.push(poly);
    }

    if (cellPolys.length === 1) {
        const single = cellPolys[0]!;
        const ring = polyToTurfRing(single);
        return ringsFromPolygonCoords([ring]);
    }

    const walked = boundaryLoopsFromCellPolys(cellPolys);
    if (walked !== undefined && walked.loops.length === 1) {
        const outer = walked.loops[0]!;
        return { rings: [outer], outlineRings: [outer] };
    }
    if (walked !== undefined && walked.loops.length > 1) {
        const outer = walked.loops.reduce((a, b) => (ringArea(b) > ringArea(a) ? b : a));
        return {
            rings: walked.loops,
            outlineRings: [outer],
        };
    }

    const union = unionPolyFeatures(cellPolys);
    return ringsFromUnionFeature(union);
}

function ringArea(ring: IPoint[]): number {
    let a = 0;
    for (let i = 0; i < ring.length; i++) {
        const p = ring[i]!;
        const q = ring[(i + 1) % ring.length]!;
        a += p.x * q.y - q.x * p.y;
    }
    return Math.abs(a) * 0.5;
}

export function polygonPointsAttr(rings: IPoint[][]): string {
    return rings
        .map((ring) => ring.map(({ x, y }) => `${x},${y}`).join(" "))
        .join(" ");
}