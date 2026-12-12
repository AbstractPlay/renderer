import { centroid } from "../common/plotting.js";
import { GridPoints, IPoint, IPolyPolygon, normalizeX } from "./_base.js";
import { hexOfHex } from "./hexOfHex.js";
import { hexRect, type HexRectLayout } from "./hexRect.js";

export type RhombilleOrient = 0 | 1 | 2;

export interface RhombilleGridResult {
    grid: GridPoints;
    polys: IPolyPolygon[][];
    orient: RhombilleOrient[][];
}

export interface RhombilleHexPatchArgs {
    readonly gridWidthMin: number;
    readonly gridWidthMax: number;
    readonly cellSize?: number;
    readonly half?: "top" | "bottom";
    readonly alternating?: boolean;
}

export interface RhombilleSlabArgs {
    readonly gridWidth: number;
    readonly gridHeight: number;
    readonly cellSize?: number;
    /** @default "slanted" */
    readonly layout?: HexRectLayout;
}

/** Pointy-top hex corners around a hex **center** point (same framing as `hexOfHex` board). */
export function hexCornersAtCenter(center: IPoint, cellSize: number): IPoint[] {
    const triWidth = cellSize / 2;
    const halfhex = triWidth / 2;
    const triHeight = (triWidth * Math.sqrt(3)) / 2;
    const anchorX = triHeight;
    const anchorY = triWidth;
    const dx = center.x - anchorX;
    const dy = center.y - anchorY;
    const local: IPoint[] = [
        { x: triHeight, y: 0 },
        { x: triHeight * 2, y: halfhex },
        { x: triHeight * 2, y: halfhex + triWidth },
        { x: triHeight, y: triWidth * 2 },
        { x: 0, y: halfhex + triWidth },
        { x: 0, y: halfhex },
    ];
    return local.map((pt) => ({ x: pt.x + dx, y: pt.y + dy }));
}

/**
 * Three rhombi per hex cell for rhombille / cube tessellation.
 * Cube (Y) vertices lie on alternating hex corners; each rhombus is one cube face into this hex.
 */
export function rhombiFromHexCenter(center: IPoint, cellSize: number): { poly: IPolyPolygon; orient: RhombilleOrient }[] {
    const c = hexCornersAtCenter(center, cellSize);
    const h = center;
    const out: { poly: IPolyPolygon; orient: RhombilleOrient }[] = [];
    for (let k = 0; k < 3; k++) {
        const orient = k as RhombilleOrient;
        const a = c[2 * k]!;
        const b = c[2 * k + 1]!;
        const d: IPoint = { x: h.x + b.x - a.x, y: h.y + b.y - a.y };
        const points = [a, b, d, h];
        out.push({
            orient,
            poly: { type: "poly", points },
        });
    }
    return out;
}

interface RhombilleScratch {
    poly: IPolyPolygon;
    orient: RhombilleOrient;
    cx: number;
    cy: number;
}

function clusterIntoRows(cells: RhombilleScratch[], yTolerance: number): RhombilleScratch[][] {
    const sorted = [...cells].sort((a, b) => {
        if (a.cy !== b.cy) {
            return a.cy - b.cy;
        }
        return a.cx - b.cx;
    });
    const rows: RhombilleScratch[][] = [];
    for (const cell of sorted) {
        const last = rows[rows.length - 1];
        if (last !== undefined && Math.abs(cell.cy - last[0]!.cy) <= yTolerance) {
            last.push(cell);
        } else {
            rows.push([cell]);
        }
    }
    for (const row of rows) {
        row.sort((a, b) => a.cx - b.cx);
    }
    return rows;
}

function rhombilleFromHexCenterGrid(hexGrid: GridPoints, cellSize: number): RhombilleGridResult {
    const scratch: RhombilleScratch[] = [];
    for (const row of hexGrid) {
        for (const center of row) {
            for (const { poly, orient } of rhombiFromHexCenter(center, cellSize)) {
                const c = centroid(poly.points);
                if (c === undefined) {
                    continue;
                }
                scratch.push({ poly, orient, cx: c.x, cy: c.y });
            }
        }
    }

    const triWidth = cellSize / 2;
    const bandHeight = (triWidth * Math.sqrt(3)) / 2;
    const clustered = clusterIntoRows(scratch, bandHeight * 0.45);

    const grid: GridPoints = [];
    const polys: IPolyPolygon[][] = [];
    const orient: RhombilleOrient[][] = [];
    for (const row of clustered) {
        const rowPts: IPoint[] = [];
        const rowPolys: IPolyPolygon[] = [];
        const rowOrient: RhombilleOrient[] = [];
        for (const cell of row) {
            rowPts.push({ x: cell.cx, y: cell.cy });
            rowPolys.push(cell.poly);
            rowOrient.push(cell.orient);
        }
        grid.push(rowPts);
        polys.push(rowPolys);
        orient.push(rowOrient);
    }

    let minX = 0;
    for (const row of grid) {
        if (row.length > 0) {
            minX = Math.min(minX, row[0]!.x);
        }
    }
    const shiftX = Math.abs(minX);
    if (shiftX !== 0) {
        const shiftGrid: GridPoints = grid.map((row) =>
            row.map((p) => ({ x: p.x + shiftX, y: p.y })),
        );
        const shiftPolys: IPolyPolygon[][] = polys.map((row) =>
            row.map((poly) => ({
                type: "poly" as const,
                points: poly.points.map((p) => ({ x: p.x + shiftX, y: p.y })),
            })),
        );
        return { grid: shiftGrid, polys: shiftPolys, orient };
    }

    return { grid: normalizeX(grid), polys, orient };
}

/**
 * Rhombille diamonds over a symmetric `hexOfHex` patch (optional `half` / `alternating`).
 */
export function rhombilleFromHexPatch(args: RhombilleHexPatchArgs): RhombilleGridResult {
    const cellSize = args.cellSize ?? 50;
    const hexGrid = hexOfHex({
        gridWidthMin: args.gridWidthMin,
        gridWidthMax: args.gridWidthMax,
        cellSize,
        half: args.half,
        alternating: args.alternating,
    });
    return rhombilleFromHexCenterGrid(hexGrid, cellSize);
}

/**
 * Rhombille diamonds over a rectangular slab of hex cells (`hexRect` layout).
 */
export function rhombilleFromHexSlab(args: RhombilleSlabArgs): RhombilleGridResult {
    const cellSize = args.cellSize ?? 50;
    const hexGrid = hexRect({
        gridWidth: args.gridWidth,
        gridHeight: args.gridHeight,
        cellSize,
        layout: args.layout ?? "slanted",
    });
    return rhombilleFromHexCenterGrid(hexGrid, cellSize);
}