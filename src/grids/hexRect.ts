import { GridPoints, IGeneratorArgs, IPoint, normalizeX } from "./_base.js";

/** Rectangular honeycomb centre lattice (same spacing as `hexOfHex` / `hexSlanted`). */
export type HexRectLayout = "slanted" | "even" | "odd";

/**
 * Width × height rectangle of hex cell centres.
 * - `slanted`: each row shifts by half a cell (`hex-slanted`, default `rhombille` slab).
 * - `even` / `odd`: alternate-row inset like `hex-even-*` / `hex-odd-*` fields.
 */
export const hexRect = (
    args: IGeneratorArgs & { readonly layout?: HexRectLayout },
): GridPoints => {
    let cellSize = 50;
    if (args.cellSize !== undefined) {
        cellSize = args.cellSize;
    }
    let gridWidth = 8;
    if (args.gridWidth !== undefined) {
        gridWidth = args.gridWidth;
    }
    let gridHeight = 8;
    if (args.gridHeight !== undefined) {
        gridHeight = args.gridHeight;
    }
    const layout = args.layout ?? "slanted";

    const actualHeight = cellSize * 0.75;
    const horiz = (cellSize * Math.sqrt(3)) / 2;
    const halfCell = horiz / 2;

    const grid: GridPoints = [];
    for (let row = 0; row < gridHeight; row++) {
        let startX: number;
        if (layout === "slanted") {
            startX = halfCell * row;
        } else if (layout === "even") {
            startX = row % 2 === 0 ? 0 : halfCell;
        } else {
            startX = row % 2 === 0 ? halfCell : 0;
        }
        const node: IPoint[] = [];
        for (let col = 0; col < gridWidth; col++) {
            node.push({ x: startX + horiz * col, y: actualHeight * row });
        }
        grid.push(node);
    }

    return normalizeX(grid);
};