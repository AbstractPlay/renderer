import { expect } from "chai";
import "mocha";
import { SVG, registerWindow, type Svg } from "@svgdotjs/svg.js";
import { createSVGWindow } from "svgdom";
import { render, type APRenderRep, type PolymatrixHex } from "../src/index.js";
import { polymatrixHexCellGeometries, polymatrixHexPlayfieldCellSize } from "../src/common/polymatrixHex.js";

const makeDraw = (): Svg => {
    const window = createSVGWindow();
    const document = window.document;
    registerWindow(window, document);
    return SVG(document.documentElement) as Svg;
};

const trominoL: PolymatrixHex = [
    [0, 0, 1],
    [1, 0, 1],
    [0, 1, 1],
];

const parsePolygonWidth = (pointsAttr: string): number => {
    const pts = pointsAttr.split(/\s+/).map((pair) => pair.split(",").map(Number));
    const xs = pts.map((p) => p[0]!);
    return Math.max(...xs) - Math.min(...xs);
};

const playfieldUseScaledWidth = (draw: Svg): number => {
    const use = draw.findOne("#pieces use")!;
    const attrW = Number(use.attr("width"));
    if (Number.isFinite(attrW) && attrW > 0) {
        return attrW;
    }
    const href = (use.attr("href") ?? use.attr("xlink:href")) as string;
    const nested = draw.findOne(href)!;
    const vb = nested.viewbox();
    const t = use.transform();
    return vb.width * t.scaleX;
};

describe("polyomino renderer hex playfield", () => {
    it("renders a polymatrixHex Polypiece on hex-of-hex with a seamless exterior path", () => {
        const json: APRenderRep = {
            renderer: "polyomino",
            board: { style: "hex-of-hex", minWidth: 4, maxWidth: 6 },
            legend: {},
            pieces: [{ row: 2, col: 2, matrix: trominoL }],
        };
        const draw = makeDraw();
        render(json, { target: draw, staticAnimations: true });
        const uses = draw.find("#pieces use");
        expect(uses.length).to.equal(1);
        const nestedId = uses[0]!.attr("href") ?? uses[0]!.attr("xlink:href");
        expect(nestedId).to.be.a("string");
        const nested = draw.findOne(nestedId as string);
        expect(nested).to.not.equal(null);
        expect(nested!.find("polygon").length).to.equal(0);
        const paths = nested!.find("path");
        expect(paths.length).to.be.at.least(2);
        for (const p of paths) {
            if ((p.attr("fill") ?? "none") === "none") {
                continue;
            }
            const stroke = p.attr("stroke");
            expect(stroke === undefined || stroke === "none").to.equal(true);
        }
    });

    it("sizes playfield hexes to match hex-of-hex board cells", () => {
        const json: APRenderRep = {
            renderer: "polyomino",
            board: { style: "hex-of-hex", minWidth: 4, maxWidth: 6 },
            legend: {},
            pieces: [{ row: 2, col: 2, matrix: trominoL }],
        };
        const draw = makeDraw();
        render(json, { target: draw, staticAnimations: true });
        const boardUse = draw.findOne("#hexes-strokes use");
        const pieceUse = draw.findOne("#pieces use");
        expect(boardUse).to.not.equal(null);
        expect(pieceUse).to.not.equal(null);
        const boardSymbolW = parsePolygonWidth(draw.findOne("#hex-symbol-poly")!.attr("points") ?? "");
        const playDim = polymatrixHexPlayfieldCellSize("hex-of-hex", 50);
        const probe = polymatrixHexCellGeometries([[0, 0, 1]], playDim, false, -1);
        const xs = probe[0]!.pts.map((p) => p.x);
        const pieceHexW = Math.max(...xs) - Math.min(...xs);
        expect(pieceHexW).to.be.closeTo(boardSymbolW, 1);
        const boardW = Number(boardUse!.attr("width"));
        const clusterW = playfieldUseScaledWidth(draw);
        expect(clusterW).to.be.lessThan(boardW * 2.5);
        expect(clusterW).to.be.greaterThan(boardW * 1.2);
        expect(Number(pieceUse!.attr("width"))).to.be.closeTo(clusterW, 0.5);
    });

    it("uses the same exterior stroke width for every playfield cluster", () => {
        const json: APRenderRep = {
            renderer: "polyomino",
            board: { style: "hex-of-hex", minWidth: 5, maxWidth: 9 },
            legend: {},
            pieces: [
                { row: 0, col: 0, matrix: [[0, 0, { fill: 1 }]] },
                {
                    row: 5,
                    col: 1,
                    matrix: [
                        [0, 2, { fill: 1 }],
                        [1, 2, { fill: 1 }],
                        [2, 1, { fill: 1 }],
                        [3, 0, { fill: 1 }],
                        [0, 1, { fill: 1 }],
                    ],
                },
            ],
        };
        const draw = makeDraw();
        render(json, { target: draw, staticAnimations: true });
        const strokeWs: number[] = [];
        for (const use of draw.find("#pieces use")) {
            const href = (use.attr("href") ?? use.attr("xlink:href")) as string;
            const nested = draw.findOne(href)!;
            for (const p of nested.find("path")) {
                if ((p.attr("fill") ?? "none") === "none") {
                    strokeWs.push(Number(p.attr("stroke-width")));
                }
            }
        }
        expect(strokeWs.length).to.be.at.least(2);
        for (const w of strokeWs) {
            expect(w).to.equal(strokeWs[0]);
        }
        expect(strokeWs[0]).to.equal(1);
    });

    it("rejects square polymatrix on hex boards", () => {
        const json: APRenderRep = {
            renderer: "polyomino",
            board: { style: "hex-of-hex", minWidth: 4, maxWidth: 6 },
            pieces: [{ row: 0, col: 0, matrix: [[1, 1], [1, 0]] }],
        };
        const draw = makeDraw();
        expect(() => render(json, { target: draw, staticAnimations: true })).to.throw(/polymatrixHex/);
    });
});