import { expect } from "chai";
import "mocha";
import { polyformToHexLintels } from "../src/common/polyhexMatrix.js";
import { isPolymatrixHoneycombConnected, polymatrixHasCellGlyphs } from "../src/common/polymatrix.js";
import type { Polymatrix } from "../src/schemas/schema.js";

const line3: Polymatrix = [
    [null, 1, 1, 1],
];

const trominoL: Polymatrix = [
    [0, 1],
    [1, 1],
];

const punctCorner: Polymatrix = [
    [{ fill: 1, glyph: "PUNCT_DOT" }],
    [1, 1],
];

describe("polyhex matrix", () => {
    it("isPolymatrixHoneycombConnected accepts honeycomb tromino layouts", () => {
        expect(isPolymatrixHoneycombConnected(trominoL)).to.equal(true);
        expect(isPolymatrixHoneycombConnected(punctCorner)).to.equal(true);
    });

    it("polyformToHexLintels omits internal edges on a three-hex line", () => {
        const cells = polyformToHexLintels(line3);
        expect(cells).to.have.length(3);
        const middle = cells.find((c) => c.matrixX === 2 && c.matrixY === 0)!;
        expect(middle.omitted.length).to.be.greaterThan(0);
        const ends = cells.filter((c) => c.matrixX !== 2);
        for (const end of ends) {
            expect(end.omitted.length).to.be.lessThan(middle.omitted.length);
        }
    });

    it("polyformToHexLintels names horizontal contact edges E and W", () => {
        const cells = polyformToHexLintels(line3);
        expect(cells.find((c) => c.matrixX === 1)!.lintel).to.equal("lintelp_E");
        expect(cells.find((c) => c.matrixX === 2)!.lintel).to.equal("lintelp_E_W");
        expect(cells.find((c) => c.matrixX === 3)!.lintel).to.equal("lintelp_W");
    });

    it("polymatrixHasCellGlyphs is true only when a cell declares glyph", () => {
        expect(polymatrixHasCellGlyphs(trominoL)).to.equal(false);
        expect(
            polymatrixHasCellGlyphs([
                [0, { fill: 1, glyph: "MINOR_DOT" }],
                [{ fill: 1, glyph: "MINOR_DOT" }, { fill: 1, glyph: "PUNCT_DOT" }],
            ]),
        ).to.equal(true);
    });
});