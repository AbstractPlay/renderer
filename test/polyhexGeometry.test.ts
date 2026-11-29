import { expect } from "chai";
import "mocha";
import { defineHex, Grid, Orientation } from "honeycomb-grid";
import { polyhexSharedEdgeOnA } from "../src/common/polyhexGeometry.js";

describe("polyhex geometry", () => {
    it("polyhexSharedEdgeOnA finds shared edge between adjacent honeycomb hexes", () => {
        const hexClass = defineHex({ orientation: Orientation.POINTY, offset: -1, dimensions: 50 });
        const grid = new Grid(hexClass, [{ q: 0, r: 0 }, { q: 1, r: 0 }]);
        const a = grid.getHex({ q: 0, r: 0 })!.corners.map((c) => ({ x: c.x, y: c.y }));
        const b = grid.getHex({ q: 1, r: 0 })!.corners.map((c) => ({ x: c.x, y: c.y }));
        expect(polyhexSharedEdgeOnA(a, b)).to.be.a("number");
    });
});