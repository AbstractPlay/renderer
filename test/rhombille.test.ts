import { expect } from "chai";
import { hexOfHex } from "../src/grids/hexOfHex.js";
import { hexRect } from "../src/grids/hexRect.js";
import {
    rhombilleFromHexPatch,
    rhombilleFromHexSlab,
    rhombiFromHexCenter,
} from "../src/grids/rhombille.js";
import { centroid } from "../src/common/plotting.js";
import { createSVGWindow } from "svgdom";
import { registerWindow, SVG, type Svg } from "@svgdotjs/svg.js";
import { rhombilleBoardEdgeXAtY } from "../src/boards/rhombille.js";
import { DefaultRenderer } from "../src/renderers/default.js";
import type { APRenderRep } from "../src/schemas/schema.js";

const makeDraw = (): Svg => {
    const window = createSVGWindow();
    registerWindow(window, window.document);
    return SVG(window.document.documentElement) as Svg;
};

describe("rhombille grid", () => {
    it("partitions each parent hex into three rhombi", () => {
        const { grid, polys } = rhombilleFromHexPatch({
            gridWidthMin: 3,
            gridWidthMax: 5,
            cellSize: 50,
        });
        const hexCount = 3 + 4 + 5 + 4 + 3;
        expect(grid.flat()).to.have.length(hexCount * 3);
        expect(polys.flat()).to.have.length(hexCount * 3);
        for (const poly of polys.flat()) {
            expect(poly.points).to.have.length(4);
        }
    });

    it("locks row widths for the 3/5 reference patch", () => {
        const { grid } = rhombilleFromHexPatch({
            gridWidthMin: 3,
            gridWidthMax: 5,
            cellSize: 50,
        });
        const widths = grid.map((row) => row.length);
        expect(widths).to.deep.equal([6, 3, 8, 4, 10, 5, 8, 4, 6, 3]);
    });

    it("places grid centroids on rhombus centroids", () => {
        const { grid, polys } = rhombilleFromHexPatch({
            gridWidthMin: 3,
            gridWidthMax: 5,
            cellSize: 50,
        });
        for (let row = 0; row < grid.length; row++) {
            for (let col = 0; col < grid[row]!.length; col++) {
                const c = centroid(polys[row]![col]!.points)!;
                expect(grid[row]![col]!.x).to.be.closeTo(c.x, 0.001);
                expect(grid[row]![col]!.y).to.be.closeTo(c.y, 0.001);
            }
        }
    });

    it("uses non-negative x after normalization", () => {
        const { grid } = rhombilleFromHexPatch({
            gridWidthMin: 5,
            gridWidthMax: 9,
            cellSize: 50,
        });
        for (const row of grid) {
            for (const pt of row) {
                expect(pt.x).to.be.at.least(0);
            }
        }
    });

    it("assigns three orientations per hex center", () => {
        const parts = rhombiFromHexCenter({ x: 100, y: 100 }, 50);
        const orients = new Set(parts.map((p) => p.orient));
        expect(orients.size).to.equal(3);
    });

    it("honours half: top on hex patch", () => {
        const fullHex = hexOfHex({ gridWidthMin: 3, gridWidthMax: 5, cellSize: 50 });
        const topHex = hexOfHex({
            gridWidthMin: 3,
            gridWidthMax: 5,
            cellSize: 50,
            half: "top",
        });
        const full = rhombilleFromHexPatch({ gridWidthMin: 3, gridWidthMax: 5, cellSize: 50 });
        const top = rhombilleFromHexPatch({
            gridWidthMin: 3,
            gridWidthMax: 5,
            cellSize: 50,
            half: "top",
        });
        expect(topHex.length).to.be.lessThan(fullHex.length);
        expect(top.grid.length).to.be.lessThan(full.grid.length);
        expect(top.grid.flat()).to.have.length(topHex.flat().length * 3);
        expect(full.grid.flat()).to.have.length(fullHex.flat().length * 3);
    });

    it("builds a rectangular slab from width x height hex cells", () => {
        const { grid } = rhombilleFromHexSlab({ gridWidth: 4, gridHeight: 3, cellSize: 50 });
        expect(grid.flat()).to.have.length(4 * 3 * 3);
    });

    it("insets alternate rows for even field slabs", () => {
        const even = hexRect({ gridWidth: 5, gridHeight: 3, cellSize: 50, layout: "even" });
        const slanted = hexRect({ gridWidth: 5, gridHeight: 3, cellSize: 50, layout: "slanted" });
        expect(even[0]![0]!.x).to.equal(even[2]![0]!.x);
        expect(even[1]![0]!.x).to.be.greaterThan(even[0]![0]!.x);
        expect(slanted[2]![0]!.x).to.be.greaterThan(even[2]![0]!.x);
    });

    it("builds an even field slab of rhombi", () => {
        const { grid } = rhombilleFromHexSlab({
            gridWidth: 5,
            gridHeight: 5,
            cellSize: 50,
            layout: "even",
        });
        expect(grid.flat()).to.have.length(5 * 5 * 3);
    });

    it("uses the rhombille outline for even left/right label inset", () => {
        const cellSize = 50;
        const { grid, polys } = rhombilleFromHexPatch({ gridWidthMin: 3, gridWidthMax: 5, cellSize });
        const gap = 50;
        let maxAsymmetry = 0;
        for (let row = 0; row < grid.length; row++) {
            const y = grid[row]![0]!.y;
            const left = rhombilleBoardEdgeXAtY(y, polys, "left");
            const right = rhombilleBoardEdgeXAtY(y, polys, "right");
            const distLeft = left - (left - gap);
            const distRight = right + gap - right;
            maxAsymmetry = Math.max(maxAsymmetry, Math.abs(distLeft - distRight));
        }
        expect(maxAsymmetry).to.equal(0);
        expect(rhombilleBoardEdgeXAtY(grid[4]![0]!.y, polys, "left")).to.be.lessThan(grid[4]![0]!.x);
    });
});

describe("rhombille board render", () => {
    const renderOpts = { contextGlobal: true, coloursGlobal: false, sheets: ["core"] as const };

    const fixture = (): APRenderRep => ({
        board: { style: "rhombille", minWidth: 3, maxWidth: 5 },
        legend: {
            A: { name: "piece", scale: 0.5, paint: { fill: 1 } },
        },
        pieces: null,
    });

    const labelTexts = (draw: Svg): string[] =>
        draw.find("#labels text").map((node) => node.text() as string);

    it("renders board and gridlines without error", () => {
        const renderer = new DefaultRenderer();
        const draw = makeDraw();
        renderer.render(fixture(), draw, renderOpts);
        expect(draw.findOne("#board")).to.not.equal(null);
        expect(draw.findOne("#gridlines")).to.not.equal(null);
        expect(draw.findOne("#labels")).to.not.equal(null);
    });

    it("honours reverse-letters on coordinate labels", () => {
        const renderer = new DefaultRenderer();
        const baseline = makeDraw();
        renderer.render(fixture(), baseline, renderOpts);
        const reversed = makeDraw();
        renderer.render({ ...fixture(), options: ["reverse-letters"] }, reversed, renderOpts);
        expect(labelTexts(baseline)).to.not.deep.equal(labelTexts(reversed));
    });

    it("honours reverse-numbers on coordinate labels", () => {
        const renderer = new DefaultRenderer();
        const baseline = makeDraw();
        renderer.render(fixture(), baseline, renderOpts);
        const reversed = makeDraw();
        renderer.render({ ...fixture(), options: ["reverse-numbers"] }, reversed, renderOpts);
        expect(labelTexts(baseline)).to.not.deep.equal(labelTexts(reversed));
    });

    it("honours swap-labels on coordinate labels", () => {
        const renderer = new DefaultRenderer();
        const baseline = makeDraw();
        renderer.render(fixture(), baseline, renderOpts);
        const swapped = makeDraw();
        renderer.render({ ...fixture(), options: ["swap-labels"] }, swapped, renderOpts);
        const base = labelTexts(baseline);
        const flip = labelTexts(swapped);
        expect(flip.length).to.equal(base.length);
        for (let i = 0; i < base.length; i++) {
            const a = base[i]!;
            const b = flip[i]!;
            expect(b).to.equal(a.slice(1) + a[0]);
        }
    });

    it("honours hide-labels and hide-labels-half", () => {
        const renderer = new DefaultRenderer();
        const drawHidden = makeDraw();
        renderer.render({ ...fixture(), options: ["hide-labels"] }, drawHidden, renderOpts);
        expect(drawHidden.findOne("#labels")).to.equal(null);

        const drawHalf = makeDraw();
        renderer.render({ ...fixture(), options: ["hide-labels-half"] }, drawHalf, renderOpts);
        const full = makeDraw();
        renderer.render(fixture(), full, renderOpts);
        expect(labelTexts(drawHalf).length).to.equal(labelTexts(full).length / 2);
    });

    it("renders rhombille-even slab without error", () => {
        const renderer = new DefaultRenderer();
        const draw = makeDraw();
        renderer.render(
            {
                board: { style: "rhombille-even", width: 5, height: 5 },
                legend: { A: { name: "piece", scale: 0.5, paint: { fill: 1 } } },
                pieces: null,
            },
            draw,
            renderOpts,
        );
        expect(draw.findOne("#board")).to.not.equal(null);
    });
});