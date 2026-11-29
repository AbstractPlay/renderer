import { expect } from "chai";
import "mocha";
import { SVG, registerWindow, type Svg } from "@svgdotjs/svg.js";
import { createSVGWindow } from "svgdom";
import { isBoardStyleOnlyInline, render, renderLegendGlyph, type APRenderRep, type PolymatrixHex } from "../src/index.js";

const makeDraw = (): Svg => {
    const window = createSVGWindow();
    const document = window.document;
    registerWindow(window, document);
    return SVG(document.documentElement) as Svg;
};

const trominoL: PolymatrixHex = [
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
];

describe("inline polymatrix glyph (board: null)", () => {
    it("isBoardStyleOnlyInline requires style without grid dimensions", () => {
        expect(isBoardStyleOnlyInline(null)).to.equal(false);
        expect(isBoardStyleOnlyInline({ style: "hex-of-hex" })).to.equal(true);
        expect(isBoardStyleOnlyInline({ style: "hex-even-f", minWidth: 3, maxWidth: 5 })).to.equal(false);
    });

    it("defaults legend square polymatrix to rects", () => {
        const json: APRenderRep = {
            board: null,
            legend: { A3: [[0, 1], [1, 1]] },
            pieces: "A3",
        };
        const draw = makeDraw();
        render(json, { target: draw, staticAnimations: true });
        const piece = draw.findOne("#A3");
        expect(piece).to.not.equal(null);
        expect(piece!.find("rect").length).to.be.greaterThan(0);
        expect(piece!.find("polygon").length).to.equal(0);
    });

    it("renders axial polymatrixHex on board null without style hint", () => {
        const json: APRenderRep = {
            board: null,
            legend: { A3: trominoL },
            pieces: "A3",
        };
        const draw = makeDraw();
        render(json, { target: draw, staticAnimations: true });
        const piece = draw.findOne("#A3");
        expect(piece).to.not.equal(null);
        expect(piece!.find("polygon").length).to.equal(3);
        expect(piece!.find("path").length).to.equal(1);
        expect(draw.findOne("#board")).to.equal(null);
    });

    it("renderLegendGlyph renders axial polys on board null", () => {
        const svg = renderLegendGlyph(trominoL, {
            target: makeDraw(),
            staticAnimations: true,
        });
        expect(svg).to.include("polygon");
        expect(svg).to.not.include("<rect");
    });

    it("renderLegendGlyph forwards repOptions hex-poly-flat", () => {
        const svg = renderLegendGlyph(trominoL, {
            repOptions: ["hex-poly-flat"],
            target: makeDraw(),
            staticAnimations: true,
        });
        expect(svg).to.include("polygon");
    });
});