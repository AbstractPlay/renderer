import { expect } from "chai";
import "mocha";
import {
    polymatrixHexChainedExteriorPaths,
    polymatrixHexCellGeometries,
    polymatrixHexExteriorSegments,
} from "../src/common/polymatrixHex.js";
import type { PolymatrixHex } from "../src/schemas/schema.js";

const trominoL: PolymatrixHex = [
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
];

describe("polymatrix honeycomb exterior edges", () => {
    it("axial tromino forms one closed exterior path", () => {
        const cs = 50;
        const flat = false;
        const segments = polymatrixHexExteriorSegments(trominoL, cs, flat);
        expect(segments.length).to.be.greaterThan(0);
        const geoms = polymatrixHexCellGeometries(trominoL, cs, flat);
        let minX = Infinity;
        let minY = Infinity;
        for (const g of geoms) {
            for (const p of g.pts) {
                minX = Math.min(minX, p.x);
                minY = Math.min(minY, p.y);
            }
        }
        const paths = polymatrixHexChainedExteriorPaths(trominoL, cs, flat, minX, minY);
        expect(paths).to.have.length(1);
        expect(paths[0]).to.match(/Z$/);
    });
});