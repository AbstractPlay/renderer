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
});

describe("rhombille board render", () => {
    const fixture = (): APRenderRep => ({
        board: { style: "rhombille", minWidth: 3, maxWidth: 5 },
        legend: {
            A: { name: "piece", scale: 0.5, paint: { fill: 1 } },
        },
        pieces: null,
    });

    it("renders board and gridlines without error", () => {
        const renderer = new DefaultRenderer();
        const draw = makeDraw();
        renderer.render(fixture(), draw, { contextGlobal: true, coloursGlobal: false, sheets: ["core"] });
        expect(draw.findOne("#board")).to.not.equal(null);
        expect(draw.findOne("#gridlines")).to.not.equal(null);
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
            { contextGlobal: true, coloursGlobal: false, sheets: ["core"] },
        );
        expect(draw.findOne("#board")).to.not.equal(null);
    });
});