import { expect } from "chai";
import { resolveCellRegion } from "../src/common/cellRegion.js";
import type { Poly } from "../src/grids/index.js";

function squarePoly(x: number, y: number, size: number): Poly {
    return {
        type: "poly",
        points: [
            { x, y },
            { x: x + size, y },
            { x: x + size, y: y + size },
            { x, y: y + size },
        ],
    };
}

describe("resolveCellRegion", () => {
    const polys: Poly[][] = [
        [squarePoly(0, 0, 10), squarePoly(10, 0, 10)],
        [squarePoly(0, 10, 10), squarePoly(10, 10, 10)],
    ];

    it("unions two edge-adjacent cells into one outline", () => {
        const region = resolveCellRegion([
            { row: 0, col: 0 },
            { row: 0, col: 1 },
        ], polys);
        expect(region.outlineRings).to.have.length(1);
        expect(region.outlineRings[0]!).to.have.length(4);
    });

    it("throws when cells are not contiguous", () => {
        expect(() =>
            resolveCellRegion([
                { row: 0, col: 0 },
                { row: 1, col: 1 },
            ], polys),
        ).to.throw(/not contiguous/i);
    });

    it("throws on duplicate cells", () => {
        expect(() =>
            resolveCellRegion([
                { row: 0, col: 0 },
                { row: 0, col: 0 },
            ], polys),
        ).to.throw(/duplicate/i);
    });

    it("throws on out-of-bounds row", () => {
        expect(() =>
            resolveCellRegion([{ row: 5, col: 0 }], polys),
        ).to.throw(/row 5/i);
    });
});