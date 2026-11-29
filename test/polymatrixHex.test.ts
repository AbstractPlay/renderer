import { expect } from "chai";
import "mocha";
import {
    isPolymatrixHex,
    isPolymatrixHexConnected,
    isPolymatrixSquare,
    polymatrixHexLayoutBox,
} from "../src/common/polymatrixHex.js";
import { polymatrixHasCellGlyphs } from "../src/common/polymatrix.js";
import type { Polymatrix, PolymatrixHex } from "../src/schemas/schema.js";

const trominoL: PolymatrixHex = [
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
];

const punctCorner: PolymatrixHex = [
    [0, 0, { fill: 1, glyph: "PUNCT_DOT" }],
    [0, 1, 1],
    [1, 1, 1],
];

const squareL: Polymatrix = [
    [0, 1],
    [1, 1],
];

describe("polymatrixHex", () => {
    it("discriminates square row/col matrices from axial triple lists", () => {
        expect(isPolymatrixSquare(squareL)).to.equal(true);
        expect(isPolymatrixHex(squareL)).to.equal(false);
        expect(isPolymatrixHex(trominoL)).to.equal(true);
        expect(isPolymatrixSquare(trominoL)).to.equal(false);
    });

    it("isPolymatrixHexConnected accepts connected tromino layouts", () => {
        expect(isPolymatrixHexConnected(trominoL)).to.equal(true);
        expect(isPolymatrixHexConnected(punctCorner)).to.equal(true);
    });

    it("polymatrixHasCellGlyphs is true only when a cell declares glyph", () => {
        expect(polymatrixHasCellGlyphs(trominoL)).to.equal(false);
        expect(polymatrixHasCellGlyphs(punctCorner)).to.equal(true);
        expect(
            polymatrixHasCellGlyphs([
                [0, 0, { fill: 1, glyph: "MINOR_DOT" }],
                [1, 0, { fill: 1, glyph: "PUNCT_DOT" }],
            ]),
        ).to.equal(true);
    });

    it("flat orientation changes layout box aspect vs pointy", () => {
        const cs = 50;
        const pointy = polymatrixHexLayoutBox(trominoL, cs, false);
        const flat = polymatrixHexLayoutBox(trominoL, cs, true);
        expect(pointy.width / pointy.height).to.not.equal(flat.width / flat.height);
    });
});