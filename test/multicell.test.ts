import { expect } from "chai";
import { createSVGWindow } from "svgdom";
import { registerWindow, SVG, type Svg } from "@svgdotjs/svg.js";
import { rhombilleFromHexSlab } from "../src/grids/rhombille.js";
import { resolveCellRegion, type RowCol } from "../src/common/cellRegion.js";
import { MulticellRenderer } from "../src/renderers/multicell.js";
import { DefaultRenderer } from "../src/renderers/default.js";
import type { APRenderRep } from "../src/schemas/schema.js";
import playground from "./fixtures/playground-samples.json" with { type: "json" };

const makeDraw = (): Svg => {
    const window = createSVGWindow();
    registerWindow(window, window.document);
    return SVG(window.document.documentElement) as Svg;
};

const baseOptions = {
    showAnnotations: true,
    contextGlobal: true,
    sheets: ["core"] as const,
    colourContext: {
        background: "#eee",
        board: "#fff",
        strokes: "#333",
        labels: "#333",
        annotations: "#c00",
        fill: "#888",
        borders: "#000",
        key: "#000",
    },
    sanitizeMode: "strict" as const,
};

function allRowCols(polys: { length: number }[][]): RowCol[] {
    const out: RowCol[] = [];
    for (let row = 0; row < polys.length; row++) {
        for (let col = 0; col < polys[row]!.length; col++) {
            out.push({ row, col });
        }
    }
    return out;
}

/** First contiguous triple on a small rhombille slab (hex token footprint). */
function findRhombilleTriple(): RowCol[] {
    const { polys } = rhombilleFromHexSlab({
        gridWidth: 4,
        gridHeight: 4,
        cellSize: 50,
        layout: "even",
    });
    const cells = allRowCols(polys);
    for (let i = 0; i < cells.length; i++) {
        for (let j = i + 1; j < cells.length; j++) {
            for (let k = j + 1; k < cells.length; k++) {
                try {
                    const region = resolveCellRegion([cells[i]!, cells[j]!, cells[k]!], polys);
                    if (region.outlineRings[0]!.length === 6) {
                        return [cells[i]!, cells[j]!, cells[k]!];
                    }
                } catch {
                    /* not contiguous */
                }
            }
        }
    }
    throw new Error("fixture: no rhombille triple found");
}

function enterAnnotationPolygonCount(draw: Svg): number {
    return draw.find("#annotations polygon").length;
}

describe("multicell renderer", () => {
    it("renders legacy multicell-square glyph rectangles", () => {
        const json = JSON.parse(playground["niche-multicell"].render) as APRenderRep;
        const draw = makeDraw();
        const renderer = new MulticellRenderer();
        renderer.render(json, draw, baseOptions);
        expect(draw.findOne("#pieces")).to.not.equal(null);
        expect(draw.find("#pieces use").length).to.be.greaterThan(0);
    });

    it("accepts multicell-square as a renderer alias", () => {
        const json = JSON.parse(playground["niche-multicell"].render) as APRenderRep;
        json.renderer = "multicell-square";
        const draw = makeDraw();
        const renderer = new MulticellRenderer();
        renderer.render(json, draw, baseOptions);
        expect(draw.find("#pieces use").length).to.be.greaterThan(0);
    });

    it("draws solid fill regions from contiguous cells on rhombille-even", () => {
        const cells = findRhombilleTriple();
        const json: APRenderRep = {
            renderer: "multicell",
            board: { style: "rhombille-even", width: 4, height: 4 },
            legend: {},
            pieces: [{ cells, colour: 1 }],
        };
        const draw = makeDraw();
        new MulticellRenderer().render(json, draw, baseOptions);
        const fills = draw.find("#pieces polygon");
        expect(fills.length).to.equal(1);
    });

    it("multicell fill pieces call boardClick with nearest cell and id or colour", () => {
        const cells = findRhombilleTriple().slice(0, 1);
        const json: APRenderRep = {
            renderer: "multicell",
            board: { style: "rhombille-even", width: 4, height: 4 },
            legend: {},
            pieces: [{ cells, colour: 2 }],
        };
        const draw = makeDraw();
        let seen: { row: number; col: number; piece: string } | undefined;
        const options = {
            ...baseOptions,
            boardClick: (row: number, col: number, piece: string) => {
                seen = { row, col, piece };
            },
        };
        new MulticellRenderer().render(json, draw, options);
        const poly = draw.findOne("#pieces polygon");
        expect(poly).to.not.equal(null);
        expect(poly!.attr("pointer-events")).to.not.equal("none");
        const box = poly!.rbox(draw);
        poly!.fire("click", { clientX: box.cx, clientY: box.cy });
        expect(seen).to.deep.equal({ row: cells[0]!.row, col: cells[0]!.col, piece: "2" });
    });

    it("uses a single union outline for multi-target enter on multicell only", () => {
        const annotation = {
            type: "enter" as const,
            targets: [{ row: 0, col: 0 }, { row: 0, col: 1 }],
        };
        const board = { style: "squares" as const, width: 4, height: 4 };
        const multicellJson: APRenderRep = {
            renderer: "multicell",
            board,
            legend: { A: { name: "piece", paint: { fill: 1 } } },
            pieces: [{ glyph: "A", row: 0, col: 2, width: 1, height: 1 }],
            annotations: [annotation],
        };
        const defaultJson: APRenderRep = {
            ...multicellJson,
            renderer: "default",
            pieces: "----\n----\n----\n----",
        };

        const multiDraw = makeDraw();
        new MulticellRenderer().render(multicellJson, multiDraw, baseOptions);
        const defaultDraw = makeDraw();
        new DefaultRenderer().render(defaultJson, defaultDraw, baseOptions);

        const multiCount = enterAnnotationPolygonCount(multiDraw);
        const defaultCount = enterAnnotationPolygonCount(defaultDraw);
        expect(multiCount).to.equal(2);
        expect(defaultCount).to.equal(4);
    });

    it("draws one enter union on 8×9 rhombille hex (Residuel regression cells)", () => {
        const cells: RowCol[] = [
            { row: 6, col: 7 },
            { row: 6, col: 8 },
            { row: 5, col: 4 },
        ];
        const json: APRenderRep = {
            renderer: "multicell",
            options: ["hide-labels"],
            board: { style: "rhombille-even", width: 8, height: 9 },
            legend: {},
            pieces: [{ cells, colour: 2 }],
            annotations: [{ type: "enter", targets: cells }],
        };
        const draw = makeDraw();
        new MulticellRenderer().render(json, draw, {
            ...baseOptions,
            useDefaults: [1, 2],
            playerPalette: [
                { kind: "colour", value: "#2196f3" },
                { kind: "colour", value: "#f44336" },
            ],
        });
        expect(enterAnnotationPolygonCount(draw)).to.equal(2);
        const region = resolveCellRegion(cells, rhombilleFromHexSlab({
            gridWidth: 8,
            gridHeight: 9,
            cellSize: 50,
            layout: "even",
        }).polys);
        expect(region.outlineRings[0]!).to.have.length(6);
    });

    it("fills residuel multicell pieces with custom player colours (six-point regions)", () => {
        const cells: RowCol[] = [
            { row: 6, col: 7 },
            { row: 6, col: 8 },
            { row: 5, col: 4 },
        ];
        const json: APRenderRep = {
            renderer: "multicell",
            options: ["hide-labels"],
            board: { style: "rhombille-even", width: 8, height: 9, rotate: 30 },
            legend: {},
            pieces: [{
                cells,
                colour: { func: "custom", default: 2, palette: 2 },
            }],
        };
        const draw = makeDraw();
        new MulticellRenderer().render(json, draw, {
            ...baseOptions,
            coloursGlobal: false,
            useDefaults: [1, 2],
            playerPalette: [
                { kind: "colour", value: "#2196f3" },
                { kind: "colour", value: "#f44336" },
            ],
        });
        expect(draw.find("#pieces polygon").length).to.equal(1);
        const region = resolveCellRegion(cells, rhombilleFromHexSlab({
            gridWidth: 8,
            gridHeight: 9,
            cellSize: 50,
            layout: "even",
        }).polys);
        expect(region.outlineRings[0]!).to.have.length(6);
        expect(region.rings).to.have.length(1);
        const fillRule = draw.find("#pieces polygon").attr("fill-rule");
        expect(fillRule === "evenodd" || (Array.isArray(fillRule) && fillRule[0] === "evenodd")).to.equal(true);
    });

    it("fills carved residuel hex boards with the same six-point region as enter outlines", () => {
        const cells: RowCol[] = [
            { row: 6, col: 7 },
            { row: 6, col: 8 },
            { row: 5, col: 4 },
        ];
        const json: APRenderRep = {
            renderer: "multicell",
            options: ["hide-labels"],
            board: {
                style: "rhombille-even",
                width: 8,
                height: 9,
                rotate: 30,
                blocked: [{ row: 0, col: 0 }, { row: 8, col: 0 }],
            },
            legend: {},
            pieces: [{ cells, colour: 1 }],
        };
        const draw = makeDraw();
        new MulticellRenderer().render(json, draw, {
            ...baseOptions,
            useDefaults: [1, 2],
            playerPalette: [
                { kind: "colour", value: "#2196f3" },
                { kind: "colour", value: "#f44336" },
            ],
        });
        const region = resolveCellRegion(cells, rhombilleFromHexSlab({
            gridWidth: 8,
            gridHeight: 9,
            cellSize: 50,
            layout: "even",
        }).polys);
        expect(region.rings[0]!).to.have.length(6);
        expect(draw.find("#pieces polygon").length).to.be.greaterThan(0);
    });
});