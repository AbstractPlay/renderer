import { expect } from "chai";
import { rhombilleFromHexSlab } from "../src/grids/rhombille.js";
import { boundaryEdgeCount, boundaryLoopsFromCellPolys } from "../src/common/cellRegionBoundary.js";
import { resolveCellRegion } from "../src/common/cellRegion.js";
import type { RowCol } from "../src/common/cellRegion.js";
import type { Poly } from "../src/grids/index.js";

function polysForCells(polys: (Poly | null)[][], cells: RowCol[]): Poly[] {
    return cells.map(({ row, col }) => polys[row]![col]!);
}

describe("resolveCellRegion rhombille", () => {
    const { polys } = rhombilleFromHexSlab({
        gridWidth: 8,
        gridHeight: 9,
        cellSize: 50,
        layout: "even",
    });

    const residuelRegression: RowCol[] = [
        { row: 6, col: 7 },
        { row: 6, col: 8 },
        { row: 5, col: 4 },
    ];

    it("outlines Residuel regression hex with six vertices", () => {
        const region = resolveCellRegion(residuelRegression, polys);
        expect(region.outlineRings).to.have.length(1);
        expect(region.outlineRings[0]!).to.have.length(6);
        expect(region.rings).to.have.length(1);
        expect(region.rings[0]!).to.have.length(6);
        const walked = boundaryLoopsFromCellPolys(polysForCells(polys, residuelRegression));
        expect(walked!.loops).to.have.length(1);
    });

    it("outlines enter annotation cells k7,l13,l14 as one six-vertex ring", () => {
        const bobEnter: RowCol[] = [
            { row: 7, col: 6 },
            { row: 6, col: 12 },
            { row: 6, col: 13 },
        ];
        const region = resolveCellRegion(bobEnter, polys);
        expect(region.rings).to.have.length(1);
        expect(region.outlineRings[0]!).to.have.length(6);
    });

    it("gives six-vertex outlines for rhombille hex footprints on 8×9", function () {
        this.timeout(30_000);
        const cells: RowCol[] = [];
        for (let row = 0; row < polys.length; row++) {
            for (let col = 0; col < polys[row]!.length; col++) {
                cells.push({ row, col });
            }
        }
        let hexCount = 0;
        for (let i = 0; i < cells.length; i++) {
            for (let j = i + 1; j < cells.length; j++) {
                for (let k = j + 1; k < cells.length; k++) {
                    const triple = [cells[i]!, cells[j]!, cells[k]!];
                    const cellPolys = polysForCells(polys, triple);
                    if (boundaryEdgeCount(cellPolys) !== 6) {
                        continue;
                    }
                    const region = resolveCellRegion(triple, polys);
                    hexCount++;
                    expect(
                        region.outlineRings[0]!,
                        `outline at ${JSON.stringify(triple)}`,
                    ).to.have.length(6);
                }
            }
        }
        expect(hexCount).to.be.greaterThan(0);
    });
});