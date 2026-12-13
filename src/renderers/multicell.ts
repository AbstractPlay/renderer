import { Svg, G as SVGG } from "@svgdotjs/svg.js";
import { GridPoints, rectOfRects, IPoint, Poly } from "../grids/index.js";
import {
    APRenderRep,
    type MulticellPiece,
    type MulticellPieceFill,
    type MulticellPieceGlyph,
} from "../schemas/schema.js";
import { usesInlineGlyphRender } from "../common/inlineGlyphBoard.js";
import { IRendererOptionsIn, RendererBase } from "./_base.js";
import { usePieceAt } from "../common/plotting.js";
import { polygonPointsAttr, resolveCellRegion } from "../common/cellRegion.js";
import { ptDistance } from "../common/plotting.js";
import { boardClickLocalPoint } from "../boards/index.js";
export function isMulticellPieceGlyph(piece: MulticellPiece): piece is MulticellPieceGlyph {
    return "glyph" in piece;
}

export function isMulticellPieceFill(piece: MulticellPiece): piece is MulticellPieceFill {
    return "cells" in piece;
}

const SQUARE_STYLES = new Set(["squares-beveled", "squares-checkered", "squares"]);

/**
 * Spanning pieces: stretched glyph rectangles on squares*, or solid fills over contiguous cells.
 */
export class MulticellRenderer extends RendererBase {

    public static readonly rendererName: string = "multicell";

    public static readonly legacyRendererNames: readonly string[] = ["multicell-square"];

    protected jsonPrechecks(json: APRenderRep): void {
        const rendererName = json.renderer ?? MulticellRenderer.rendererName;
        const allowed = new Set<string>([
            MulticellRenderer.rendererName,
            ...MulticellRenderer.legacyRendererNames,
        ]);
        if (!allowed.has(rendererName)) {
            throw new Error(
                `Renderer mismatch. The JSON data you provided is intended for the "${rendererName}" renderer, but the "${MulticellRenderer.rendererName}" renderer received it.`,
            );
        }
        if (json.renderer === undefined) {
            json.renderer = "multicell";
        }
        this.json = json;
    }

    public render(json: APRenderRep, draw: Svg, options: IRendererOptionsIn): void {
        this.jsonPrechecks(json);
        if (this.json === undefined) {
            throw new Error("JSON prechecks fatally failed.");
        }
        this.optionsPrecheck(options);
        this.rootSvg = draw;

        if (usesInlineGlyphRender(this.json.board)) {
            return this.renderGlyph();
        }
        if (this.json.board === null) {
            throw new Error("Board is required.");
        }
        if (!("style" in this.json.board)) {
            throw new Error(`This 'board' schema cannot be handled by the '${MulticellRenderer.rendererName}' renderer.`);
        }

        this.loadLegend({ preserve: false });

        const style = this.json.board.style;
        let annotationGrid: GridPoints;
        let boardPolys: Poly[][] | undefined;
        let boardFill: Poly | undefined;
        let squareCornerGrid: GridPoints | undefined;

        if (SQUARE_STYLES.has(style)) {
            const board = this.dispatchBoardRender();
            annotationGrid = board.grid;
            boardPolys = board.polys;
            boardFill = board.boardFill;
            const bw = "width" in this.json.board ? this.json.board.width : undefined;
            const bh = "height" in this.json.board ? this.json.board.height : undefined;
            if (bw === undefined || bh === undefined) {
                throw new Error("Square boards require `width` and `height` for multicell glyph placement.");
            }
            squareCornerGrid = rectOfRects({
                gridHeight: bh + 1,
                gridWidth: bw + 1,
                cellSize: this.cellsize,
            });
            squareCornerGrid = squareCornerGrid.map((row) =>
                row.map((cell) => ({ x: cell.x - (this.cellsize / 2), y: cell.y - (this.cellsize / 2) } as IPoint)),
            );
        } else if (style === "rhombille" || style === "rhombille-even" || style === "rhombille-odd") {
            const board = this.dispatchBoardRender();
            annotationGrid = board.grid;
            boardPolys = board.polys;
            boardFill = board.boardFill;
            if (boardPolys === undefined) {
                throw new Error(`The ${style} board did not provide polygons required for multicell fill pieces.`);
            }
        } else {
            throw new Error(`The requested board style (${style}) is not supported by the multicell renderer.`);
        }

        const boardGroup = this.rootSvg.findOne("#board") as SVGG;
        const group = boardGroup.group().id("pieces");
        if (
            this.json.pieces !== null
            && Array.isArray(this.json.pieces)
            && !Array.isArray(this.json.pieces[0])
        ) {
            const pieces = [...(this.json.pieces as MulticellPiece[])];
            pieces.forEach((p) => {
                if (p.z === undefined) {
                    p.z = 0;
                }
            });
            pieces.sort((a, b) => a.z! - b.z!);

            for (const piece of pieces) {
                if (isMulticellPieceGlyph(piece)) {
                    if (squareCornerGrid === undefined) {
                        throw new Error("Glyph rectangle pieces require a squares* board.");
                    }
                    this.renderGlyphPiece(group, piece, squareCornerGrid);
                } else if (isMulticellPieceFill(piece)) {
                    this.renderFillPiece(group, piece, boardPolys!, annotationGrid);
                } else {
                    throw new Error("Invalid multicell piece.");
                }
            }
        }

        if (this.options.showAnnotations) {
            this.annotateBoard(annotationGrid, boardPolys, {
                multiTargetEnterExitUnion: true,
            });
        }

        const backfilled = this.backFill(boardFill, true);
        const box = this.rotateBoard();
        const layoutBox = this.placeTrackAreas(box);
        this.piecesArea(layoutBox);
        this.placeButtonBar(layoutBox);
        this.placeKey(layoutBox);
        if (!backfilled) {
            this.backFill(boardFill);
        }
    }

    private renderGlyphPiece(group: SVGG, piece: MulticellPieceGlyph, gridPoints: GridPoints): void {
        if (piece.width === undefined) {
            piece.width = 1;
        }
        if (piece.height === undefined) {
            piece.height = 1;
        }
        const { row, col } = piece;
        const svg = this.rootSvg!.findOne("#" + piece.glyph) as Svg;
        if (svg === null || svg === undefined) {
            throw new Error(`Could not find the requested piece (${piece.glyph}). Each piece in the \`pieces\` property *must* exist in the \`legend\`.`);
        }
        let { x: tlx, y: tly } = gridPoints[row]![col]!;
        const factor = 1.25;
        let realwidth = (piece.width * this.cellsize);
        tlx += (realwidth * (1 - factor)) / 2;
        realwidth *= factor;
        let realheight = (piece.height * this.cellsize);
        tly += (realheight * (1 - factor)) / 2;
        realheight *= factor;
        const cx = tlx + realwidth / 2;
        const cy = tly + realheight / 2;
        const use = group.use(svg).width(realwidth).height(realheight).center(cx, cy);
        if (this.fillPiecesClickable()) {
            const payload = piece.id ?? piece.glyph;
            use.click((e: Event) => {
                this.options.boardClick!(row, col, payload);
                e.stopPropagation?.();
            });
        }
    }

    private fillPiecesClickable(): boolean {
        return (
            this.options.boardClick !== undefined
            && (this.json?.options === undefined || !this.json.options.includes("no-piece-click"))
        );
    }

    private fillPieceClickPayload(piece: MulticellPieceFill): string {
        if (piece.id !== undefined) {
            return piece.id;
        }
        const colour = piece.colour;
        if (typeof colour === "number" || typeof colour === "string") {
            return String(colour);
        }
        if (typeof colour === "object" && colour !== null && "palette" in colour) {
            return String((colour as { palette: number }).palette);
        }
        return String(this.resolveColour(colour));
    }

    private nearestCellInFill(
        cells: { row: number; col: number }[],
        grid: GridPoints,
        clientX: number,
        clientY: number,
    ): { row: number; col: number } {
        const board = this.rootSvg!.findOne("#board") as SVGG;
        const clicked = boardClickLocalPoint(board, clientX, clientY);
        let best = cells[0]!;
        let bestDist = Infinity;
        for (const c of cells) {
            const pt = grid[c.row]?.[c.col];
            if (pt === undefined) {
                continue;
            }
            const dist = ptDistance(pt.x, pt.y, clicked.x, clicked.y);
            if (dist < bestDist) {
                bestDist = dist;
                best = c;
            }
        }
        return best;
    }

    private renderFillPiece(
        group: SVGG,
        piece: MulticellPieceFill,
        polys: Poly[][],
        grid: GridPoints,
    ): void {
        const cells = piece.cells.map((c) => {
            if (c.row === undefined || c.col === undefined) {
                throw new Error("Each cell in a multicell fill piece requires `row` and `col`.");
            }
            return { row: c.row, col: c.col };
        });
        const region = resolveCellRegion(cells, polys);
        const fillColour = this.resolveColour(piece.colour) as string;
        const pointsAttr = polygonPointsAttr(region.rings);
        const poly = group
            .polygon(pointsAttr)
            .fill(fillColour)
            .stroke("none")
            .attr("fill-rule", "evenodd");
        if (this.fillPiecesClickable()) {
            const payload = this.fillPieceClickPayload(piece);
            poly.click((e: Event) => {
                const mouse = e as MouseEvent;
                const hit = this.nearestCellInFill(cells, grid, mouse.clientX, mouse.clientY);
                this.options.boardClick!(hit.row, hit.col, payload);
                e.stopPropagation?.();
            });
        }
        void poly;
    }

    private renderGlyph(): void {
        if (this.json === undefined || this.rootSvg === undefined) {
            throw new Error("Object in invalid state!");
        }
        this.loadLegend();
        if (this.json.pieces === null) {
            throw new Error("There must be a piece given in the `pieces` property.");
        }
        const key = this.json.pieces as string;
        const piece = this.rootSvg.findOne("#" + key) as Svg;
        if (piece === null || piece === undefined) {
            throw new Error(`Could not find the requested piece (${key}). Each piece in the \`pieces\` property *must* exist in the \`legend\`.`);
        }
        this.rootSvg.viewbox(0, 0, this.cellsize, this.cellsize);
        usePieceAt({
            svg: this.rootSvg,
            piece,
            cellsize: this.cellsize,
            x: this.cellsize / 2,
            y: this.cellsize / 2,
            scalingFactor: 0.9,
        });
    }
}

/** @deprecated Use {@link MulticellRenderer}; `multicell-square` remains a renderer alias. */
export const MulticellSquareRenderer = MulticellRenderer;