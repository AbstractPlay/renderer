import { expect } from "chai";
import { rhombilleFromHexPatch, rhombiFromHexCenter } from "../src/grids/rhombille.js";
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
});