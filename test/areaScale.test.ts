import { expect } from "chai";
import { areaLayoutScale, piecesAreaColumnCount } from "../src/common/areaScale.js";

describe("areaLayoutScale", () => {
    it("defaults to 1 when scale is omitted", () => {
        expect(areaLayoutScale({})).to.equal(1);
    });

    it("passes through positive multipliers", () => {
        expect(areaLayoutScale({ scale: 2 })).to.equal(2);
        expect(areaLayoutScale({ scale: 0.5 })).to.equal(0.5);
    });

    it("falls back to 1 for invalid values", () => {
        expect(areaLayoutScale({ scale: 0 })).to.equal(1);
        expect(areaLayoutScale({ scale: -1 })).to.equal(1);
        expect(areaLayoutScale({ scale: Number.NaN })).to.equal(1);
    });
});

describe("piecesAreaColumnCount", () => {
    it("shrinks auto wrap columns when the area scale dial is above 1", () => {
        expect(piecesAreaColumnCount(600, 100, 1)).to.equal(6);
        expect(piecesAreaColumnCount(600, 100, 2)).to.equal(3);
    });

    it("honours fixed width in piece slots regardless of box width", () => {
        expect(piecesAreaColumnCount(600, 100, 2, 6)).to.equal(6);
    });
});