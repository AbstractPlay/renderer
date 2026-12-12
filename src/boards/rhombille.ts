import {
    GridPoints,
    IPolyPolygon,
    rhombilleFromHexPatch,
    rhombilleFromHexSlab,
    type HexRectLayout,
    type RhombilleGridResult,
} from "../grids/index.js";
import { RendererBase } from "../renderers/_base.js";
import { offsetPolygon } from "../common/plotting.js";
import {
    attachNearestGridPointClick,
    BoardReturn,
    boardFillBBoxFromGrid,
    createGridlineLayers,
    getBoardFill,
} from "./index.js";

function xsAtBoardSliceY(y: number, polys: IPolyPolygon[][]): number[] {
    const xs: number[] = [];
    const eps = 1e-6;
    for (const row of polys) {
        for (const poly of row) {
            const pts = poly.points;
            const n = pts.length;
            for (let i = 0; i < n; i++) {
                const a = pts[i]!;
                const b = pts[(i + 1) % n]!;
                if (Math.abs(a.y - y) <= eps) {
                    xs.push(a.x);
                }
                if (Math.abs(b.y - y) <= eps) {
                    xs.push(b.x);
                }
                if (Math.abs(a.y - b.y) <= eps) {
                    if (Math.abs(a.y - y) <= eps) {
                        xs.push(a.x, b.x);
                    }
                    continue;
                }
                if ((a.y < y && b.y > y) || (a.y > y && b.y < y)) {
                    const t = (y - a.y) / (b.y - a.y);
                    xs.push(a.x + t * (b.x - a.x));
                }
            }
        }
    }
    return xs;
}

/** Outermost rhombille board x at a horizontal slice (even left/right label offset). */
export function rhombilleBoardEdgeXAtY(
    y: number,
    polys: IPolyPolygon[][],
    side: "left" | "right",
): number {
    const xs = xsAtBoardSliceY(y, polys);
    if (xs.length > 0) {
        return side === "left" ? Math.min(...xs) : Math.max(...xs);
    }
    const fallback = polys.flatMap((row) => row.flatMap((poly) => poly.points.map((p) => p.x)));
    return side === "left" ? Math.min(...fallback) : Math.max(...fallback);
}

export const rhombille = (ctx: RendererBase): BoardReturn => {
    if (ctx.json === undefined || ctx.rootSvg === undefined) {
        throw new Error("Object in an invalid state!");
    }

    if (ctx.json.board === null) {
        throw new Error("Board is required.");
    }

    const board = ctx.json.board;
    const style = "style" in board && board.style !== undefined ? board.style : "rhombille";
    const slabWidth = "width" in board && board.width !== undefined ? board.width : undefined;
    const slabHeight = "height" in board && board.height !== undefined ? board.height : undefined;
    const minWidth = "minWidth" in board && board.minWidth !== undefined ? board.minWidth : undefined;
    const maxWidth = "maxWidth" in board && board.maxWidth !== undefined ? board.maxWidth : undefined;

    const hasSlab = slabWidth !== undefined && slabHeight !== undefined;
    const hasHex = minWidth !== undefined && maxWidth !== undefined;

    let slabLayout: HexRectLayout = "slanted";
    if (style === "rhombille-even") {
        slabLayout = "even";
    } else if (style === "rhombille-odd") {
        slabLayout = "odd";
    } else if (style !== "rhombille") {
        throw new Error(`Unknown rhombille board style: ${style}`);
    }

    if ((style === "rhombille-even" || style === "rhombille-odd") && hasHex) {
        throw new Error("`rhombille-even` and `rhombille-odd` use `width` and `height` only (like hex fields), not `minWidth` / `maxWidth`.");
    }
    if ((style === "rhombille-even" || style === "rhombille-odd") && !hasSlab) {
        throw new Error("The `rhombille-even` and `rhombille-odd` styles require `width` and `height`.");
    }
    if (hasHex && style !== "rhombille") {
        throw new Error("Hex patch sizing (`minWidth` / `maxWidth`) is only valid for `style`: `rhombille`.");
    }

    if (hasSlab && hasHex) {
        throw new Error("Rhombille boards use either `width` and `height` (rectangular slab) or `minWidth` and `maxWidth` (hex patch), not both.");
    }
    if (!hasSlab && !hasHex) {
        throw new Error("Rhombille boards require `width` and `height`, or `minWidth` and `maxWidth`.");
    }

    let half: "top" | "bottom" | undefined;
    let alternating = false;
    if (hasHex) {
        if (maxWidth! <= minWidth!) {
            throw new Error("The `rhombille` board requires `maxWidth` greater than `minWidth`.");
        }
        if ("half" in board && board.half !== undefined && board.half !== null) {
            half = board.half;
        }
        if ("alternatingSymmetry" in board && board.alternatingSymmetry) {
            alternating = true;
        }
        if (half !== undefined && alternating) {
            throw new Error("`half` and `alternatingSymmetry` are mutually exclusive on `rhombille` boards.");
        }
    } else {
        if (slabWidth! < 1 || slabHeight! < 1) {
            throw new Error("The `rhombille` slab requires `width` and `height` of at least 1.");
        }
        if (
            ("half" in board && board.half !== undefined && board.half !== null)
            || ("alternatingSymmetry" in board && board.alternatingSymmetry)
        ) {
            throw new Error("`half` and `alternatingSymmetry` only apply to `minWidth` / `maxWidth` hex patches.");
        }
    }

    const cellsize = ctx.cellsize;

    let baseStroke = 1;
    let baseColour = ctx.options.colourContext.strokes;
    let baseOpacity = 1;
    if ("strokeWeight" in board && board.strokeWeight !== undefined) {
        baseStroke = board.strokeWeight;
    }
    if ("strokeColour" in board && board.strokeColour !== undefined) {
        baseColour = ctx.resolveColour(board.strokeColour) as string;
    }
    if ("strokeOpacity" in board && board.strokeOpacity !== undefined) {
        baseOpacity = board.strokeOpacity;
    }

    let generated: RhombilleGridResult;
    if (hasSlab) {
        generated = rhombilleFromHexSlab({
            gridWidth: slabWidth!,
            gridHeight: slabHeight!,
            cellSize: cellsize,
            layout: slabLayout,
        });
    } else {
        generated = rhombilleFromHexPatch({
            gridWidthMin: minWidth!,
            gridWidthMax: maxWidth!,
            cellSize: cellsize,
            half,
            alternating,
        });
    }
    const { grid, polys } = generated;

    const boardGroup = ctx.rootSvg.group().id("board");
    const layers = createGridlineLayers(boardGroup);
    const gridlines = layers.root;

    ctx.markBoard({ svgGroup: gridlines, preGridLines: true, grid, polys });

    const labelHeight = grid.length;
    let labelColour = ctx.options.colourContext.labels;
    if ("labelColour" in board && board.labelColour !== undefined) {
        labelColour = ctx.resolveColour(board.labelColour) as string;
    }
    let labelOpacity = 1;
    if ("labelOpacity" in board && board.labelOpacity !== undefined) {
        labelOpacity = board.labelOpacity;
    }
    if (ctx.json.options === undefined || !ctx.json.options.includes("hide-labels")) {
        const labels = boardGroup.group().id("labels");

        let customLabels: string[] | undefined;
        if ("columnLabels" in board && board.columnLabels !== undefined) {
            customLabels = board.columnLabels;
        }
        const columnLabels = ctx.getLabels(customLabels, labelHeight);
        if (ctx.json.options !== undefined && ctx.json.options.includes("reverse-letters")) {
            columnLabels.reverse();
        }
        const swapLabels = ctx.json.options?.includes("swap-labels") ?? false;
        const hideHalf = ctx.json.options?.includes("hide-labels-half") ?? false;
        // Anchors sit on the outer rhombus outline (not hex centres); use a tighter gap than hex-of-tri.
        const labelGap = ctx.scaleCoordinateLabelGap(cellsize * 0.45);

        const fuseLabel = (letter: string, num: string): string =>
            (swapLabels ? num + letter : letter + num);

        for (let row = 0; row < grid.length; row++) {
            let leftNum = "1";
            let rightNum = grid[row]!.length.toString();
            if (ctx.json.options !== undefined && ctx.json.options.includes("reverse-numbers")) {
                const scratch = leftNum;
                leftNum = rightNum;
                rightNum = scratch;
            }

            const letter = columnLabels[labelHeight - row - 1]!;
            const rowY = grid[row]![0]!.y;
            const edgeLeftX = rhombilleBoardEdgeXAtY(rowY, polys, "left");
            const edgeRightX = rhombilleBoardEdgeXAtY(rowY, polys, "right");
            const pointL = { x: edgeLeftX - labelGap, y: rowY };
            const pointR = { x: edgeRightX + labelGap, y: rowY };
            ctx.applyCoordinateLabelStyle(
                labels.text(fuseLabel(letter, leftNum)),
                labelColour,
                labelOpacity,
            ).center(pointL.x, pointL.y);
            if (!hideHalf) {
                ctx.applyCoordinateLabelStyle(
                    labels.text(fuseLabel(letter, rightNum)),
                    labelColour,
                    labelOpacity,
                ).center(pointR.x, pointR.y);
            }
        }
    }

    type Blocked = [{ row: number; col: number }, ...{ row: number; col: number }[]];
    let blocked: Blocked | undefined;
    const boardJson = ctx.json.board;
    if (
        boardJson !== null
        && "blocked" in boardJson
        && boardJson.blocked !== undefined
        && boardJson.blocked !== null
        && Array.isArray(boardJson.blocked)
        && boardJson.blocked.length > 0
    ) {
        blocked = [...(boardJson.blocked as Blocked)];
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

    const boardFill = hasSlab
        ? boardFillBBoxFromGrid(grid, cellsize / 1.5)
        : boardFillHexFromGrid(grid, cellsize);

    if (ctx.options.boardClick !== undefined) {
        attachNearestGridPointClick(boardGroup, grid, boardFill, ctx.options.boardClick, { blocked });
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