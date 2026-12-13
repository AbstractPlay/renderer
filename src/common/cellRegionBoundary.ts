import type { IPoint, Poly } from "../grids/index.js";
import { circle2poly } from "./plotting.js";

const SNAP_EPS = 1e-4;
function dist(a: IPoint, b: IPoint): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function snapCoord(v: number): number {
    return Math.round(v / SNAP_EPS) * SNAP_EPS;
}

function snapPoint(p: IPoint): IPoint {
    return { x: snapCoord(p.x), y: snapCoord(p.y) };
}

function vertexKey(p: IPoint): string {
    const s = snapPoint(p);
    return `${s.x},${s.y}`;
}

function ringPoints(poly: Poly): IPoint[] {
    if (poly.type === "circle") {
        return circle2poly(poly.cx, poly.cy, poly.r).map(([x, y]) => ({ x, y }));
    }
    if (poly.type === "path") {
        throw new Error("Path polygons cannot be walked for cell regions.");
    }
    return poly.points;
}

function undirectedEdgeKey(a: IPoint, b: IPoint): string {
    const ka = vertexKey(a);
    const kb = vertexKey(b);
    return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
}

function registerPoint(p: IPoint, pointStore: Map<string, IPoint>): IPoint {
    const key = vertexKey(p);
    let stored = pointStore.get(key);
    if (stored === undefined) {
        stored = snapPoint(p);
        pointStore.set(key, stored);
    }
    return stored;
}

function crossZ(o: IPoint, a: IPoint, b: IPoint): number {
    return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Remove middle vertices on straight segments (snapped lattice edges). */
export function simplifyCollinearRing(ring: IPoint[]): IPoint[] {
    if (ring.length <= 3) {
        return ring;
    }
    let simplified = [...ring];
    let changed = true;
    while (changed && simplified.length > 3) {
        changed = false;
        const next: IPoint[] = [];
        const n = simplified.length;
        for (let i = 0; i < n; i++) {
            const prev = simplified[(i + n - 1) % n]!;
            const cur = simplified[i]!;
            const nxt = simplified[(i + 1) % n]!;
            const d1 = dist(prev, cur);
            const d2 = dist(cur, nxt);
            if (d1 <= SNAP_EPS || d2 <= SNAP_EPS) {
                changed = true;
                continue;
            }
            const sin = Math.abs(crossZ(prev, cur, nxt)) / (d1 * d2);
            if (sin <= 1e-3) {
                changed = true;
                continue;
            }
            next.push(cur);
        }
        simplified = next;
    }
    return simplified;
}

export interface BoundaryWalkResult {
    loops: IPoint[][];
}

/**
 * Outer boundary of a union of playfield cell polygons via shared-edge cancellation.
 * Returns one or more closed loops (no duplicate closing vertex).
 */
export function boundaryLoopsFromCellPolys(polys: Poly[]): BoundaryWalkResult | undefined {
    const pointStore = new Map<string, IPoint>();
    const edgeCounts = new Map<string, number>();

    for (const poly of polys) {
        const pts = ringPoints(poly);
        if (pts.length < 3) {
            continue;
        }
        for (let i = 0; i < pts.length; i++) {
            const a = registerPoint(pts[i]!, pointStore);
            const b = registerPoint(pts[(i + 1) % pts.length]!, pointStore);
            const key = undirectedEdgeKey(a, b);
            edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
        }
    }

    const boundaryAdj = new Map<string, string[]>();
    for (const [key, count] of edgeCounts) {
        if (count !== 1) {
            continue;
        }
        const [ka, kb] = key.split("|");
        if (ka === undefined || kb === undefined) {
            continue;
        }
        const listA = boundaryAdj.get(ka) ?? [];
        listA.push(kb);
        boundaryAdj.set(ka, listA);
        const listB = boundaryAdj.get(kb) ?? [];
        listB.push(ka);
        boundaryAdj.set(kb, listB);
    }

    for (const neighbors of boundaryAdj.values()) {
        if (neighbors.length !== 2) {
            return undefined;
        }
    }

    const usedEdges = new Set<string>();
    const loops: IPoint[][] = [];

    for (const [key, count] of edgeCounts) {
        if (count !== 1 || usedEdges.has(key)) {
            continue;
        }
        const parts = key.split("|");
        const ka = parts[0];
        const kb = parts[1];
        if (ka === undefined || kb === undefined) {
            continue;
        }
        usedEdges.add(key);
        const loopKeys: string[] = [ka];
        let prevKey = ka;
        let curKey = kb;

        while (curKey !== ka) {
            loopKeys.push(curKey);
            const neighbors = boundaryAdj.get(curKey);
            if (neighbors === undefined || neighbors.length !== 2) {
                return undefined;
            }
            const nextKey = neighbors[0] === prevKey ? neighbors[1]! : neighbors[0]!;
            const stepKey = undirectedEdgeKey(pointStore.get(prevKey)!, pointStore.get(curKey)!);
            usedEdges.add(stepKey);
            prevKey = curKey;
            curKey = nextKey;
            if (loopKeys.length > boundaryAdj.size + 1) {
                return undefined;
            }
        }

        usedEdges.add(undirectedEdgeKey(pointStore.get(prevKey)!, pointStore.get(ka)!));

        loops.push(simplifyCollinearRing(loopKeys.map((k) => pointStore.get(k)!)));
    }

    if (loops.length === 0) {
        return undefined;
    }

    return { loops };
}

/** Number of undirected edges on the union boundary (6 for a rhombille hex token). */
export function boundaryEdgeCount(polys: Poly[]): number {
    const pointStore = new Map<string, IPoint>();
    const edgeCounts = new Map<string, number>();
    for (const poly of polys) {
        const pts = ringPoints(poly);
        for (let i = 0; i < pts.length; i++) {
            const a = registerPoint(pts[i]!, pointStore);
            const b = registerPoint(pts[(i + 1) % pts.length]!, pointStore);
            const key = undirectedEdgeKey(a, b);
            edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
        }
    }
    let n = 0;
    for (const c of edgeCounts.values()) {
        if (c === 1) {
            n++;
        }
    }
    return n;
}

/** Single outer loop suitable for stroke/fill when the region has no holes. */
export function singleBoundaryLoop(polys: Poly[]): IPoint[] | undefined {
    const walked = boundaryLoopsFromCellPolys(polys);
    if (walked === undefined || walked.loops.length !== 1) {
        return undefined;
    }
    return walked.loops[0];
}