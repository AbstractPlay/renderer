import { expect } from "chai";
import "mocha";
import { polymatrixHexExteriorStrokeWidth, polymatrixHexLayoutBox } from "../src/common/polymatrixHex.js";
import type { PolymatrixHex } from "../src/schemas/schema.js";

const trominoL: PolymatrixHex = [
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
];

describe("polymatrixHexExteriorStrokeWidth", () => {
    it("scales stroke with layout span", () => {
        const cs = 50;
        const box = polymatrixHexLayoutBox(trominoL, cs, false);
        const w = polymatrixHexExteriorStrokeWidth(trominoL, box, cs, 1);
        expect(w).to.be.greaterThan(0.5);
        expect(w).to.be.lessThan(3);
    });
});