import { Poly } from "../grids/index.js";
import { circle2poly } from "./plotting.js";
import turfUnion from "@turf/union";
import { polygon as turfPoly, Properties, Feature, Polygon, MultiPolygon } from "@turf/helpers";
import getConvexHull from "monotone-chain-convex-hull";

export function polyToTurfRing(p: Poly): [number, number][] {
    let pts: [number, number][];
    if (p.type === "circle") {
        pts = circle2poly(p.cx, p.cy, p.r);
    } else if (p.type === "path") {
        throw new Error("Path polygons cannot be unioned for cell regions.");
    } else {
        pts = p.points.map((pt) => [pt.x, pt.y] as [number, number]);
    }
    if (pts.length === 0) {
        throw new Error("Empty polygon.");
    }
    if (pts[0]![0] !== pts[pts.length - 1]![0] || pts[0]![1] !== pts[pts.length - 1]![1]) {
        pts.push(pts[0]!);
    }
    return pts;
}

export function unionPolyFeatures(polys: Poly[]): Feature<Polygon | MultiPolygon, Properties> {
    const turfed = polys.map((p) => turfPoly([polyToTurfRing(p)]));
    let union: Feature<Polygon | MultiPolygon, Properties> | null = turfed.pop()!;
    while (turfed.length > 0) {
        const next = turfed.pop()! as Feature<Polygon | MultiPolygon, Properties>;
        union = turfUnion(union, next);
        if (union === null) {
            throw new Error("Got null while joining polygons.");
        }
    }
    return union;
}

export const unionPolys = (polys: Poly[]): [number,number][] => {
    const union = unionPolyFeatures(polys.flat());
    return union.geometry.coordinates[0] as [number,number][];
}

export const convexHullPolys = (polys: Poly[]): [number,number][] => {
    const allPts: [number,number][] = polys.flat().map(p => {
        let pts: [number,number][];
        if (p.type === "circle") {
            pts = circle2poly(p.cx, p.cy, p.r);
        } else {
            pts = [...p.points.map(pt => [pt.x, pt.y] as [number,number])];
        }
        return pts;
    }).flat();
    return getConvexHull(allPts);
}
