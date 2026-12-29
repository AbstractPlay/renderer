import type { IPoint } from "../grids/_base.js";

/** Extra viewBox margin so exterior edge strokes are not clipped when icons are scaled. */
export const POLYHEX_ICON_STROKE_PAD = 2;

const pointKey = (p: IPoint): string => `${p.x.toFixed(4)},${p.y.toFixed(4)}`;

const samePoint = (a: IPoint, b: IPoint): boolean => pointKey(a) === pointKey(b);

export type ExteriorSegment = { a: IPoint; b: IPoint };

/** Edge index on polygon `a` that is shared with polygon `b` (unset if none). */
export function polyhexSharedEdgeOnA(
    a: IPoint[],
    b: IPoint[],
    epsilon: number = 0,
): number | undefined {
    const close = (p: IPoint, q: IPoint): boolean => {
        if (epsilon <= 0) {
            return samePoint(p, q);
        }
        return Math.hypot(p.x - q.x, p.y - q.y) <= epsilon;
    };
    for (let i = 0; i < 6; i++) {
        const e1a = a[i]!;
        const e1b = a[(i + 1) % 6]!;
        for (let j = 0; j < 6; j++) {
            const e2a = b[j]!;
            const e2b = b[(j + 1) % 6]!;
            if (close(e1a, e2b) && close(e1b, e2a)) {
                return i;
            }
        }
    }
    return undefined;
}

/** Chain outer segments into closed path data (local coords after offset). */
export function chainExteriorSegmentsToPathD(
    segments: ExteriorSegment[],
    offsetX: number,
    offsetY: number,
): string[] {
    if (segments.length === 0) {
        return [];
    }
    const remaining = [...segments];
    const paths: string[] = [];
    while (remaining.length > 0) {
        const seg = remaining.pop()!;
        const verts: IPoint[] = [seg.a, seg.b];
        let extended = true;
        while (extended) {
            extended = false;
            const tail = verts[verts.length - 1]!;
            const head = verts[0]!;
            for (let i = 0; i < remaining.length; i++) {
                const s = remaining[i]!;
                if (samePoint(s.a, tail)) {
                    verts.push(s.b);
                    remaining.splice(i, 1);
                    extended = true;
                    break;
                }
                if (samePoint(s.b, tail)) {
                    verts.push(s.a);
                    remaining.splice(i, 1);
                    extended = true;
                    break;
                }
                if (samePoint(s.b, head)) {
                    verts.unshift(s.a);
                    remaining.splice(i, 1);
                    extended = true;
                    break;
                }
                if (samePoint(s.a, head)) {
                    verts.unshift(s.b);
                    remaining.splice(i, 1);
                    extended = true;
                    break;
                }
            }
        }
        const closed = verts.length > 2 && samePoint(verts[0]!, verts[verts.length - 1]!);
        const uniqueVerts = closed ? verts.slice(0, -1) : verts;
        const parts = uniqueVerts.map((p, i) => {
            const x = p.x - offsetX;
            const y = p.y - offsetY;
            return i === 0 ? `M ${x},${y}` : `L ${x},${y}`;
        });
        if (uniqueVerts.length > 2) {
            parts.push("Z");
        }
        paths.push(parts.join(" "));
    }
    return paths;
}

/** Exterior edge indices on a cell polygon (omit edges shared with another occupied cell). Keys are `q,r`. */
export function polymatrixCellExteriorEdgeIndices(
    polygonsByCell: Map<string, IPoint[]>,
    x: number,
    y: number,
    edgeEpsilon: number = 0,
): number[] {
    const self = polygonsByCell.get(`${x},${y}`);
    if (self === undefined) {
        return [];
    }
    const exterior: number[] = [];
    for (let edge = 0; edge < 6; edge++) {
        let internal = false;
        for (const [key, poly] of polygonsByCell) {
            if (key === `${x},${y}`) {
                continue;
            }
            if (polyhexSharedEdgeOnA(self, poly, edgeEpsilon) === edge) {
                internal = true;
                break;
            }
        }
        if (!internal) {
            exterior.push(edge);
        }
    }
    return exterior;
}

export function polymatrixExteriorSegmentsFromPolygons(
    polygonsByCell: Map<string, IPoint[]>,
    exteriorEdges: (x: number, y: number) => number[],
): ExteriorSegment[] {
    const out: ExteriorSegment[] = [];
    const seen = new Set<string>();
    for (const key of polygonsByCell.keys()) {
        const [xs, ys] = key.split(",");
        const x = Number(xs);
        const y = Number(ys);
        const pts = polygonsByCell.get(key)!;
        for (const edge of exteriorEdges(x, y)) {
            const a = pts[edge]!;
            const b = pts[(edge + 1) % 6]!;
            const ka = pointKey(a);
            const kb = pointKey(b);
            const id = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
            if (seen.has(id)) {
                continue;
            }
            seen.add(id);
            out.push({ a, b });
        }
    }
    return out;
}