import { expect } from "chai";
import "mocha";
import { SVG, registerWindow, type Svg } from "@svgdotjs/svg.js";
import { createSVGWindow } from "svgdom";
import { piecesAreasUsePolymatrixIcons, render, type APRenderRep } from "../src/index.js";

const makeDraw = (): Svg => {
    const window = createSVGWindow();
    const document = window.document;
    registerWindow(window, document);
    return SVG(document.documentElement) as Svg;
};

describe("pieces areas on hex boards (schema routing)", () => {
    it("does not treat sheet-glyph hand areas as polymatrix stash", () => {
        const rep: APRenderRep = {
            board: { style: "hex-of-hex", minWidth: 5, maxWidth: 9 },
            legend: {
                a1sci: [
                    { name: "piece", colour: 1 },
                    { name: "scientist", colour: 1 },
                ],
            },
            pieces: "-\n-",
            areas: [
                {
                    type: "pieces",
                    label: "Hand",
                    pieces: [
                        "a1sci",
                        { piece: "a1sci", text: "×2", textPosition: "below" },
                    ],
                },
            ],
        };
        expect(piecesAreasUsePolymatrixIcons(rep)).to.equal(false);
        const draw = makeDraw();
        expect(() => render(rep, { target: draw, staticAnimations: true })).to.not.throw();
        expect(draw.findOne("#_pieces0")).to.not.equal(null);
    });

    it("still routes PÜNCT-style polymatrix stash keys through polymatrix hand layout", () => {
        const rep: APRenderRep = {
            renderer: "isometric",
            board: { style: "hex-of-hex", minWidth: 4, maxWidth: 6 },
            legend: { M1T: [[0, { fill: 1 }], [{ fill: 1 }, { fill: 1, glyph: "circle" }]] },
            pieces: [
                [[], [], [], []],
                [[], [], [], [], []],
                [[], [], [], [], [], []],
                [[], [], [], [], []],
                [[], [], [], []],
            ],
            areas: [{ type: "pieces", label: "stash", pieces: ["M1T"] }],
        };
        expect(piecesAreasUsePolymatrixIcons(rep)).to.equal(true);
    });
});