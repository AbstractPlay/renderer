import { Box as SVGBox, Svg } from "@svgdotjs/svg.js";
import type { AreaPieces, AreaPolyomino } from "../schemas/schema.js";
import { isPolymatrixHex } from "../common/polymatrixHex.js";
import type { RendererBase } from "./_base.js";
import { areaTitleBand, measureAreaTitle, placeAreaTitleInBand } from "../common/areaLabelText.js";
import { labelDisplayText } from "../common/renderLabel.js";
import { x2uid } from "../common/glyph2uid.js";
import { areaLayoutScale, piecesAreaColumnCount } from "../common/areaScale.js";
import { polymatrixHasCellGlyphs, polymatrixLattice } from "../common/polymatrix.js";

const icons = new Map<string, string>([
    ["flipy", `<symbol id="_icon-flipy" viewBox="0 0 24 24" fill="none"><path d="M2 18.1136V5.88641C2 4.18426 2 3.33319 2.54242 3.05405C3.08484 2.77491 3.77738 3.26959 5.16247 4.25894L6.74371 5.3884C7.35957 5.8283 7.6675 6.04825 7.83375 6.3713C8 6.69435 8 7.07277 8 7.8296V16.1705C8 16.9273 8 17.3057 7.83375 17.6288C7.6675 17.9518 7.35957 18.1718 6.74372 18.6117L5.16248 19.7411C3.77738 20.7305 3.08484 21.2251 2.54242 20.946C2 20.6669 2 19.8158 2 18.1136Z" stroke="#1C274C" stroke-width="1.5"/><path d="M22 18.1136V5.88641C22 4.18426 22 3.33319 21.4576 3.05405C20.9152 2.77491 20.2226 3.26959 18.8375 4.25894L17.2563 5.3884C16.6404 5.8283 16.3325 6.04825 16.1662 6.3713C16 6.69435 16 7.07277 16 7.8296V16.1705C16 16.9273 16 17.3057 16.1662 17.6288C16.3325 17.9518 16.6404 18.1718 17.2563 18.6117L18.8375 19.7411C20.2226 20.7305 20.9152 21.2251 21.4576 20.946C22 20.6669 22 19.8158 22 18.1136Z" stroke="#1C274C" stroke-width="1.5"/><path opacity="0.5" d="M12 14V10" stroke="#1C274C" stroke-width="1.5" stroke-linecap="round"/><path opacity="0.5" d="M12 6V2" stroke="#1C274C" stroke-width="1.5" stroke-linecap="round"/><path opacity="0.5" d="M12 22V18" stroke="#1C274C" stroke-width="1.5" stroke-linecap="round"/></symbol>`],
    ["flipx", `<symbol id="_icon-flipx" viewBox="0 0 24 24" fill="none"><path d="M5.88641 2L18.1137 2C19.8158 2 20.6669 2 20.946 2.54242C21.2251 3.08484 20.7305 3.77738 19.7411 5.16247L18.6117 6.74372C18.1718 7.35957 17.9518 7.6675 17.6288 7.83375C17.3057 8 16.9273 8 16.1705 8L7.8296 8C7.07276 8 6.69435 8 6.3713 7.83375C6.04824 8 5.82829 7.35957 5.3884 6.74372L4.25894 5.16248C3.26959 3.77738 2.77491 3.08484 3.05405 2.54242C3.33319 2 4.18426 2 5.88641 2Z" stroke="#1C274C" stroke-width="1.5"/><path d="M5.88641 22L18.1136 22C19.8158 22 20.6669 22 20.946 21.4576C21.2251 20.9152 20.7305 20.2226 19.7411 18.8375L18.6117 17.2563C18.1718 16.6404 17.9518 16.3325 17.6288 16.1662C17.3057 16 16.9273 16 16.1705 16L7.8296 16C7.07276 16 6.69435 16 6.3713 16.1662C6.04824 16.3325 5.8283 16.6404 5.3884 17.2563L4.25894 18.8375C3.26959 20.2226 2.77491 20.9152 3.05405 21.4576C3.33319 22 4.18426 22 5.88641 22Z" stroke="#1C274C" stroke-width="1.5"/><path opacity="0.5" d="M10 12L14 12" stroke="#1C274C" stroke-width="1.5" stroke-linecap="round"/><path opacity="0.5" d="M18 12L22 12" stroke="#1C274C" stroke-width="1.5" stroke-linecap="round"/><path opacity="0.5" d="M2 12L6 12" stroke="#1C274C" stroke-width="1.5" stroke-linecap="round"/></symbol>`],
    ["cw", `<symbol id="_icon-cw" viewBox="0 0 24 24" fill="none"><path d="M11.5 20.5C6.80558 20.5 3 16.6944 3 12C3 7.30558 6.80558 3.5 11.5 3.5C16.1944 3.5 20 7.30558 20 12C20 13.5433 19.5887 14.9905 18.8698 16.238M22.5 15L18.8698 16.238M17.1747 12.3832L18.5289 16.3542L18.8698 16.238" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>`],
    ["ccw", `<symbol id="_icon-ccw" viewBox="0 0 24 24" fill="none"><path d="M12.5 20.5C17.1944 20.5 21 16.6944 21 12C21 7.30558 17.1944 3.5 12.5 3.5C7.80558 3.5 4 7.30558 4 12C4 13.5433 4.41128 14.9905 5.13022 16.238M1.5 15L5.13022 16.238M6.82531 12.3832L5.47107 16.3542L5.13022 16.238" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>`],
    ["cancel", `<symbol id="_icon-cancel" fill="#000000" viewBox="0 0 32 32"><path d="M16 29c-7.18 0-13-5.82-13-13s5.82-13 13-13 13 5.82 13 13-5.82 13-13 13zM16 6c-5.522 0-10 4.478-10 10s4.478 10 10 10c5.523 0 10-4.478 10-10s-4.477-10-10-10zM20.537 19.535l-1.014 1.014c-0.186 0.186-0.488 0.186-0.675 0l-2.87-2.87-2.87 2.87c-0.187 0.186-0.488 0.186-0.675 0l-1.014-1.014c-0.186-0.186-0.186-0.488 0-0.675l2.871-2.869-2.871-2.87c-0.186-0.187-0.186-0.489 0-0.676l1.014-1.013c0.187-0.187 0.488-0.187 0.675 0l2.87 2.87 2.87-2.87c0.187-0.187 0.489-0.187 0.675 0l1.014 1.013c0.186 0.187 0.186 0.489 0 0.676l-2.871 2.87 2.871 2.869c0.186 0.187 0.186 0.49 0 0.675z"></path></symbol>`],
]);

function boardLattice(renderer: RendererBase): "square" | "hex" {
    if (renderer.json === undefined || renderer.json.board === null || !("style" in renderer.json.board) || renderer.json.board.style === undefined) {
        return "square";
    }
    return polymatrixLattice(renderer.json.board.style);
}

function polyominoAreaLattice(area: AreaPolyomino, renderer: RendererBase): "square" | "hex" {
    if (area.lattice === "hex" || area.lattice === "square") {
        return area.lattice;
    }
    return boardLattice(renderer);
}

/** Match polyomino hand scale; polymatrix icons are authored at board `cellsize`. */
const POLYOMINO_HAND_SCALE = 0.9;

export function renderPolyominoAreas(
    this: RendererBase,
    box: SVGBox,
    opts?: { boardBottomExtra?: number; dominoTilesUnsupported?: boolean },
): { newY: number | undefined; width: number | undefined } {
    if (this.rootSvg === undefined || this.json === undefined || this.json.areas === undefined) {
        return { newY: undefined, width: undefined };
    }
    const areas = this.json.areas.filter((x) => x.type === "pieces" || x.type === "polyomino");
    if (areas.length === 0) {
        return { newY: undefined, width: undefined };
    }
    const boardBottom = box.y2 + (opts?.boardBottomExtra ?? this.cellsize);
    let placeY = boardBottom + this.cellsize * 0.33;

    for (let iArea = 0; iArea < areas.length; iArea++) {
        const area = areas[iArea] as AreaPieces | AreaPolyomino;
        if (area.type === "pieces") {
            const dial = areaLayoutScale(area);
            const numPieces = area.pieces.length;
            const textHeight = (this.cellsize / 3) * dial;
            const cellsize = this.cellsize * dial;
            const slotPitch = cellsize;
            const rowHeight = cellsize;
            const autoCols = piecesAreaColumnCount(box.width, this.cellsize, dial);
            const desiredWidth =
                area.width === undefined ? autoCols : Math.min(area.width, autoCols);
            const numRows = Math.ceil(numPieces / desiredWidth);
            const areaWidth = slotPitch * desiredWidth;
            const areaLabelText = labelDisplayText(area.label);
            const labelFill = this.options.colourContext.strokes;
            const areaLabelMeasure = measureAreaTitle(this.rootSvg, areaLabelText, textHeight, labelFill);
            const titleBand = areaTitleBand(areaLabelMeasure.height, textHeight);
            const areaHeight = titleBand + rowHeight * numRows;
            let markWidth = 0;
            let markColour: string | undefined;
            if ("ownerMark" in area && area.ownerMark !== undefined) {
                markWidth = 15;
                markColour = this.resolveColour(area.ownerMark) as string;
            }
            const nested = this.rootSvg.nested().id(`_pieces${iArea}`).size(areaWidth + 2, areaHeight + 2).viewbox(-1 - markWidth - 5, -1, areaWidth + 2 + markWidth + 10, areaHeight + 2);
            if ("background" in area && area.background !== undefined) {
                nested.rect(areaWidth, areaHeight).fill(area.background as string);
            }
            for (let iPiece = 0; iPiece < area.pieces.length; iPiece++) {
                const p = area.pieces[iPiece];
                if (typeof p !== "string") {
                    if (opts?.dominoTilesUnsupported) {
                        throw new Error("Domino tile refs in a `pieces` area are not supported by the polyomino renderer.");
                    }
                    continue;
                }
                const row = Math.floor(iPiece / desiredWidth);
                const col = iPiece % desiredWidth;
                const piece = this.rootSvg.findOne("#" + p) as Svg;
                if (piece === null || piece === undefined) {
                    throw new Error(`Could not find the requested piece (${p}). Each piece in the stack *must* exist in the \`legend\`.`);
                }
                const cx = col * slotPitch + slotPitch / 2;
                const cy = titleBand + row * rowHeight + rowHeight / 2;
                const legendEntry = this.json.legend?.[p];
                const hexMatrix =
                    legendEntry !== undefined && isPolymatrixHex(legendEntry) ? legendEntry : undefined;
                let use: ReturnType<Svg["use"]>;
                if (hexMatrix !== undefined) {
                    // Legend polymatrices share a max viewbox (see loadLegend); scale via a fixed
                    // cell slot like the square branch — not per-piece bbox — so monohex and polyhex
                    // cells match in the stash.
                    use = nested
                        .use(piece)
                        .size(cellsize, cellsize)
                        .center(cx, cy)
                        .scale(POLYOMINO_HAND_SCALE, POLYOMINO_HAND_SCALE, cx, cy);
                } else {
                    const newx = col * cellsize;
                    const newy = titleBand + row * cellsize;
                    use = nested
                        .use(piece)
                        .size(cellsize, cellsize)
                        .move(newx, newy)
                        .scale(POLYOMINO_HAND_SCALE, POLYOMINO_HAND_SCALE, newx + cellsize / 2, newy + cellsize / 2);
                }
                if (this.options.boardClick !== undefined) {
                    use.click((e: Event) => {
                        this.options.boardClick!(-1, -1, p);
                        e.stopPropagation();
                    });
                }
            }
            this.addPiecesAreaVeil(nested, area, areaWidth, areaHeight, titleBand);
            if (markWidth > 0 && markColour !== undefined) {
                nested.rect(markWidth, nested.bbox().height).fill(markColour).stroke({ width: 1, color: "black" }).dmove(markWidth * -1 - 5, 0);
            }
            const { textWidth: areaLabelWidth } = placeAreaTitleInBand(this.rootSvg, nested, areaLabelText, {
                fontSize: textHeight,
                fill: labelFill,
            });
            nested.width(Math.max(areaWidth, areaLabelWidth));
            nested.move(box.x, placeY);
            placeY += areaHeight + 2 + this.cellsize * 0.5 * dial;
        } else {
            const polyArea = area;
            const dial = areaLayoutScale(polyArea);
            const lattice = polyominoAreaLattice(polyArea, this);
            const iconOrder =
                lattice === "hex" ? (["ccw", "cw", "cancel"] as const) : (["ccw", "cw", "flipx", "flipy", "cancel"] as const);
            const numRows = lattice === "hex" ? 3 : 5;
            const desiredWidth = lattice === "hex" ? 3 : 5;
            const textHeight = (this.cellsize / 3) * dial;
            const cellsize = this.cellsize * dial;
            const areaWidth = cellsize * desiredWidth;
            const polyLabelText = labelDisplayText(area.label);
            const polyLabelFill = this.options.colourContext.strokes;
            const polyLabelMeasure = measureAreaTitle(this.rootSvg, polyLabelText, textHeight, polyLabelFill);
            const polyTitleBand = areaTitleBand(polyLabelMeasure.height, textHeight);
            const previewRows = lattice === "hex" ? 2 : numRows - 1;
            const areaHeight = polyTitleBand + cellsize * (1 + previewRows);
            const hexInlineStaging = lattice === "hex" && this.shouldInlinePolyominoStagingPreview(area.matrix);
            const nested = this.rootSvg
                .nested()
                .id(`_polyomino${iArea}`)
                .size(areaWidth + 2, areaHeight + 2)
                .viewbox(-1 - 5, -1, areaWidth + 2 + 10, areaHeight + 2);
            if (hexInlineStaging) {
                nested.attr("overflow", "visible");
            }
            if ("background" in area && area.background !== undefined) {
                // @ts-expect-error SVGjs fill typing vs resolveMarkerFill union
                nested.rect(areaWidth, areaHeight).fill(this.resolveMarkerFill(area.background, 1));
            }
            for (const v of icons.values()) {
                this.rootSvg.defs().svg(v);
            }
            for (let i = 0; i < iconOrder.length; i++) {
                const key = iconOrder[i]!;
                const piece = this.rootSvg.findOne(`#_icon-${key}`) as Svg;
                if (piece === null || piece === undefined) {
                    throw new Error(`Could not load the icon ${key}`);
                }
                const iconInk = this.options.colourContext.strokes;
                if (key === "cancel") {
                    piece.fill(iconInk);
                }
                piece.find("path").each((e) => e.stroke(iconInk));
                const newx = i * cellsize;
                const newy = polyTitleBand;
                nested.use(piece).size(cellsize, cellsize).move(newx, newy).scale(0.75, 0.75, newx + cellsize / 2, newy + cellsize / 2);
                const handler = nested.rect(cellsize, cellsize).move(newx, newy).stroke("none").fill({ color: "#fff", opacity: 0 });
                if (this.options.boardClick !== undefined) {
                    handler.click((e: Event) => {
                        this.options.boardClick!(-1, -1, `_btn_${key}`);
                        e.stopPropagation();
                    });
                }
            }
            const rotateWithBoard = polyArea.rotateWithBoard ?? true;
            const previewOpts = {
                divided: true,
                tlmark: !polymatrixHasCellGlyphs(area.matrix),
                rotateWithBoard,
            };
            const previewBoxW = areaWidth;
            const previewBoxH = cellsize * previewRows;
            const inlinePreview = this.shouldInlinePolyominoStagingPreview(area.matrix);
            let preview: { width: number; height: number };
            if (inlinePreview) {
                const slot = nested.nested().attr("overflow", "visible");
                preview = this.buildPolyominoStagingPreview(slot, area.matrix, previewOpts);
                const previewScale =
                    lattice === "hex"
                        ? inlinePreview
                            ? Math.min(previewBoxW, previewBoxH) / Math.max(preview.width, preview.height)
                            : Math.min(previewBoxW / preview.width, previewBoxH / preview.height)
                        : undefined;
                if (previewScale !== undefined) {
                    const dw = preview.width * previewScale;
                    const dh = preview.height * previewScale;
                    slot
                        .size(dw, dh)
                        .move((previewBoxW - dw) / 2, polyTitleBand + cellsize + (previewBoxH - dh) / 2);
                } else {
                    slot.size(previewBoxW, previewBoxH).move(0, polyTitleBand + cellsize);
                }
            } else {
                const uid = x2uid(area.matrix);
                const poly = this.rootSvg.defs()
                    .nested()
                    .id(`_polyomino-area-${uid}`)
                    .attr("overflow", "visible");
                preview = this.buildPolyominoStagingPreview(poly, area.matrix, previewOpts);
                const previewScale =
                    lattice === "hex"
                        ? Math.min(previewBoxW / preview.width, previewBoxH / preview.height)
                        : undefined;
                if (previewScale !== undefined) {
                    const dw = preview.width * previewScale;
                    const dh = preview.height * previewScale;
                    nested
                        .use(poly)
                        .size(dw, dh)
                        .move((previewBoxW - dw) / 2, polyTitleBand + cellsize + (previewBoxH - dh) / 2);
                } else {
                    nested.use(poly).size(previewBoxW, previewBoxH).move(0, polyTitleBand + cellsize);
                }
            }
            const { textWidth: polyLabelWidth } = placeAreaTitleInBand(this.rootSvg, nested, polyLabelText, {
                fontSize: textHeight,
                fill: polyLabelFill,
            });
            nested.width(Math.max(areaWidth, polyLabelWidth));
            nested.move(box.x, placeY);
            placeY += areaHeight + 2 + this.cellsize * 0.33 * dial;
        }
    }
    return { newY: undefined, width: undefined };
}