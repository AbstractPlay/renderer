import { GridPoints, IPolyPolygon, rhombilleFromHexPatch } from "../grids/index.js";
import { RendererBase } from "../renderers/_base.js";
import { offsetPolygon } from "../common/plotting.js";
import {
    attachNearestGridPointClick,
    BoardReturn,
    createGridlineLayers,
    getBoardFill,
} from "./index.js";

export const rhombille = (ctx: RendererBase): BoardReturn => {
    if (ctx.json === undefined || ctx.rootSvg === undefined) {
        throw new Error("Object in an invalid state!");
    }

    if (
        ctx.json.board === null
        || !("minWidth" in ctx.json.board)
        || !("maxWidth" in ctx.json.board)
        || ctx.json.board.minWidth === undefined
        || ctx.json.board.maxWidth === undefined
    ) {
        throw new Error("Both the `minWidth` and `maxWidth` properties are required for this board type.");
    }
    const minWidth = ctx.json.board.minWidth;
    const maxWidth = ctx.json.board.maxWidth;
    if (minWidth < 2) {
        throw new Error("The `rhombille` board requires `minWidth` of at least 2.");
    }
    if (maxWidth <= minWidth) {
        throw new Error("The `rhombille` board requires `maxWidth` greater than `minWidth`.");
    }

    const cellsize = ctx.cellsize;

    let baseStroke = 1;
    let baseColour = ctx.options.colourContext.strokes;
    let baseOpacity = 1;
    if ("strokeWeight" in ctx.json.board && ctx.json.board.strokeWeight !== undefined) {
        baseStroke = ctx.json.board.strokeWeight;
    }
    if ("strokeColour" in ctx.json.board && ctx.json.board.strokeColour !== undefined) {
        baseColour = ctx.resolveColour(ctx.json.board.strokeColour) as string;
    }
    if ("strokeOpacity" in ctx.json.board && ctx.json.board.strokeOpacity !== undefined) {
        baseOpacity = ctx.json.board.strokeOpacity;
    }

    const { grid, polys } = rhombilleFromHexPatch({
        gridWidthMin: minWidth,
        gridWidthMax: maxWidth,
        cellSize: cellsize,
    });

    const board = ctx.rootSvg.group().id("board");
    const layers = createGridlineLayers(board);
    const gridlines = layers.root;

    ctx.markBoard({ svgGroup: gridlines, preGridLines: true, grid, polys });

    type Blocked = [{ row: number; col: number }, ...{ row: number; col: number }[]];
    let blocked: Blocked | undefined;
    if (
        ctx.json.board.blocked !== undefined
        && ctx.json.board.blocked !== null
        && Array.isArray(ctx.json.board.blocked)
        && ctx.json.board.blocked.length > 0
    ) {
        blocked = [...(ctx.json.board.blocked as Blocked)];
    }

    const nodeBlocked = (r: number, c: number) =>
        blocked?.find((b) => b.row === r && b.col === c) !== undefined;

    const [hexFill, hexOpacity] = getBoardFill(ctx);
    for (let row = 0; row < polys.length; row++) {
        for (let col = 0; col < polys[row]!.length; col++) {
            if (nodeBlocked(row, col)) {
                continue;
            }
            const poly = polys[row]![col]!;
            layers.fill
                .polygon(poly.points.map((pt) => `${pt.x},${pt.y}`).join(" "))
                .fill({ color: hexFill, opacity: hexOpacity })
                .addClass("aprender-backfill-board")
                .stroke("none");
        }
    }

    const strokeAttrs = {
        width: baseStroke,
        color: baseColour,
        opacity: baseOpacity,
        linecap: "round" as const,
        linejoin: "round" as const,
    };
    for (let row = 0; row < polys.length; row++) {
        for (let col = 0; col < polys[row]!.length; col++) {
            if (nodeBlocked(row, col)) {
                continue;
            }
            const poly = polys[row]![col]!;
            const outline = layers.strokes
                .polygon(poly.points.map((pt) => `${pt.x},${pt.y}`).join(" "))
                .stroke(strokeAttrs)
                .fill({ color: "white", opacity: 0 });
            if (ctx.options.boardClick !== undefined) {
                outline.click(() => ctx.options.boardClick!(row, col, ""));
            }
        }
    }

    ctx.markBoard({ svgGroup: gridlines, preGridLines: false, grid, polys });

    const boardFill = boardFillHexFromGrid(grid, cellsize);

    if (ctx.options.boardClick !== undefined) {
        attachNearestGridPointClick(board, grid, boardFill, ctx.options.boardClick, { blocked });
    }

    return { grid, polys, boardFill };
};

function boardFillHexFromGrid(grid: GridPoints, cellsize: number): IPolyPolygon {
    const numTop = 0;
    const numBottom = grid.length - 1;
    const widest = Math.max(...grid.map((row) => row.length));
    const numWidest = grid.findIndex((row) => row.length === widest);
    if (numWidest !== numTop && numWidest !== numBottom) {
        return {
            type: "poly",
            points: offsetPolygon([
                { x: grid[numTop]![0]!.x, y: grid[numTop]![0]!.y },
                { x: grid[numTop]![grid[numTop]!.length - 1]!.x, y: grid[numTop]![grid[numTop]!.length - 1]!.y },
                {
                    x: grid[numWidest]![grid[numWidest]!.length - 1]!.x,
                    y: grid[numWidest]![grid[numWidest]!.length - 1]!.y,
                },
                {
                    x: grid[numBottom]![grid[numBottom]!.length - 1]!.x,
                    y: grid[numBottom]![grid[numBottom]!.length - 1]!.y,
                },
                { x: grid[numBottom]![0]!.x, y: grid[numBottom]![0]!.y },
                { x: grid[numWidest]![0]!.x, y: grid[numWidest]![0]!.y },
            ], cellsize / 1.5),
        };
    }
    const ptWideL = { x: grid[numWidest]![0]!.x, y: grid[numWidest]![0]!.y };
    const ptWideR = {
        x: grid[numWidest]![grid[numWidest]!.length - 1]!.x,
        y: grid[numWidest]![grid[numWidest]!.length - 1]!.y,
    };
    const ptOtherL = { x: grid[numTop]![0]!.x, y: grid[numTop]![0]!.y };
    const ptOtherR = {
        x: grid[numTop]![grid[numTop]!.length - 1]!.x,
        y: grid[numTop]![grid[numTop]!.length - 1]!.y,
    };
    return {
        type: "poly",
        points: offsetPolygon([ptWideL, ptOtherL, ptOtherR, ptWideR], cellsize / 1.5),
    };
}