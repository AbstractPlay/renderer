import { Container as SVGContainer, Symbol as SVGSymbol } from "@svgdotjs/svg.js";
import { defineGlyph } from "../registry/defineGlyph.js";
import type { SlotMeta } from "../registry/glyphDefinition.js";
import type { ISheet } from "../ISheet.js";

const sheet: ISheet = {
    name: "sleepers",
    // tslint:disable-next-line:object-literal-sort-keys
    description: "Glyphs for Sleepers (Stephen Tavener / nestorgames; used with permission).",
    cellsize: 100,
    glyphs: new Map<string, (canvas: SVGContainer) => SVGSymbol>(),
};

const SLEEPERS_MARK_SLOTS: Record<string, SlotMeta> = {
    fill: {
        channels: ["fill", "stroke"],
        description: "Overlay mark ink (composite layers; tint with paint.fill or bestContrast).",
    },
};

const INK = "#000";
const SW = 4.5;
const SW_HEAVY = 5.5;
const VIEW = { minX: 0, minY: 0, width: 100, height: 100 } as const;

function finishMark(group: ReturnType<SVGContainer["symbol"]>): SVGSymbol {
    group.viewbox(VIEW.minX, VIEW.minY, VIEW.width, VIEW.height);
    return group;
}

function registerSleepersGlyph(glyphName: string, build: (canvas: SVGContainer) => SVGSymbol): void {
    defineGlyph(sheet.name, glyphName, { slots: SLEEPERS_MARK_SLOTS, build }, sheet.glyphs);
}

function inkDot(
    group: ReturnType<SVGContainer["symbol"]>,
    cx: number,
    cy: number,
    radius: number,
): void {
    group
        .circle(radius * 2)
        .center(cx, cy)
        .attr("data-slot-fill", "fill")
        .fill(INK);
}

function inkStroke(width: number = SW): { color: string; width: number; linecap: "round"; linejoin: "round" } {
    return { color: INK, width, linecap: "round", linejoin: "round" };
}

/**
 * Filled arrowhead at `tip`, pointing along unitless tangent `(tangentX, tangentY)` toward the tip.
 * Inline geometry only — `<marker>` refs break when glyphs are instanced via `<use>` (contact sheet).
 */
function inkArrowhead(
    group: ReturnType<SVGContainer["symbol"]>,
    tipX: number,
    tipY: number,
    tangentX: number,
    tangentY: number,
    length: number = 10,
    halfWidth: number = 5,
): void {
    const len = Math.hypot(tangentX, tangentY) || 1;
    const ux = tangentX / len;
    const uy = tangentY / len;
    const px = -uy;
    const py = ux;
    const bx = tipX - ux * length;
    const by = tipY - uy * length;
    group
        .polygon(
            `${tipX},${tipY} ${bx + px * halfWidth},${by + py * halfWidth} ${bx - px * halfWidth},${by - py * halfWidth}`,
        )
        .attr("data-slot-fill", "fill")
        .fill(INK);
}

function hexPolygonPoints(cx: number, cy: number, radius: number): string {
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
        const deg = 60 * i - 30;
        const rad = (deg * Math.PI) / 180;
        pts.push(`${cx + radius * Math.cos(rad)},${cy + radius * Math.sin(rad)}`);
    }
    return pts.join(" ");
}

function inkX(
    group: ReturnType<SVGContainer["symbol"]>,
    cx: number,
    cy: number,
    half: number,
    strokeWidth: number = SW,
): void {
    const s = inkStroke(strokeWidth);
    group
        .line(cx - half, cy - half, cx + half, cy + half)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(s);
    group
        .line(cx - half, cy + half, cx + half, cy - half)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(s);
}

const SW_SABOTEUR = 2.8;

function saboteurCell(group: ReturnType<SVGContainer["symbol"]>, cx: number, cy: number): void {
    const r = 7.25;
    group
        .circle(r * 2)
        .center(cx, cy)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(inkStroke(SW_SABOTEUR));
    inkX(group, cx, cy, r * 0.58, SW_SABOTEUR);
}

// Alphabetize by glyph name, please!

registerSleepersGlyph("diversion", (canvas: SVGContainer) => {
    const group = canvas.symbol();
    const hexR = 10;
    const innerR = 5.75;
    const leftCx = 26;
    const rightCx = 74;
    const cy = 54;
    const hexStroke = inkStroke(SW_HEAVY);
    const arcStroke = inkStroke(SW);
    group
        .polygon(hexPolygonPoints(leftCx, cy, hexR))
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(hexStroke);
    group
        .polygon(hexPolygonPoints(leftCx, cy, innerR))
        .attr("data-slot-fill", "fill")
        .fill(INK);
    group
        .polygon(hexPolygonPoints(rightCx, cy, hexR))
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(hexStroke);
    const arcCtrlY = 8;
    const arcEndX = rightCx - 6;
    const arcEndY = cy - 4;
    group
        .path(`M ${leftCx} ${cy} Q 50 ${arcCtrlY} ${arcEndX} ${arcEndY}`)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke({ ...arcStroke, linecap: "round" });
    inkArrowhead(group, arcEndX, arcEndY, arcEndX - 50, arcEndY - arcCtrlY, 12, 6);
    return finishMark(group);
});

registerSleepersGlyph("double-agent", (canvas: SVGContainer) => {
    const group = canvas.symbol();
    const s = inkStroke(7);
    const y = 50;
    const x1 = 20;
    const x2 = 80;
    const headLen = 12;
    const headHalf = 6;
    group
        .line(x1 + headLen, y, x2 - headLen, y)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(s);
    inkArrowhead(group, x1, y, -1, 0, headLen, headHalf);
    inkArrowhead(group, x2, y, 1, 0, headLen, headHalf);
    return finishMark(group);
});

registerSleepersGlyph("immigration", (canvas: SVGContainer) => {
    const group = canvas.symbol();
    const s = inkStroke(SW_HEAVY);
    for (const cx of [30, 70]) {
        group
            .circle(24)
            .center(cx, 50)
            .attr("data-slot-stroke", "fill")
            .fill("none")
            .stroke(s);
        group
            .line(cx - 9, 50 - 16, cx + 9, 50 + 16)
            .attr("data-slot-stroke", "fill")
            .fill("none")
            .stroke(s);
    }
    return finishMark(group);
});

registerSleepersGlyph("informant", (canvas: SVGContainer) => {
    const group = canvas.symbol();
    const cx = 50;
    const cy = 50;
    inkDot(group, cx, cy, 6);
    const r = 26;
    const s = inkStroke(SW);
    // End slightly below east so the head tangent isn't vertical (wings would sit purely
    // on/in the radius and the outer wing reads as a misplaced notch at 3 o'clock).
    const endTheta = (11 * Math.PI) / 180;
    const endX = cx + r * Math.cos(endTheta);
    const endY = cy + r * Math.sin(endTheta);
    const tanX = -Math.sin(endTheta);
    const tanY = Math.cos(endTheta);
    const headLen = 10;
    const headHalf = 4;
    const tipX = endX + (tanX * headLen) / Math.hypot(tanX, tanY);
    const tipY = endY + (tanY * headLen) / Math.hypot(tanX, tanY);
    group
        .path(`M ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${endX} ${endY}`)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke({ ...s, linecap: "butt" });
    inkArrowhead(group, tipX, tipY, tanX, tanY, headLen, headHalf);
    return finishMark(group);
});

registerSleepersGlyph("master-of-disguise", (canvas: SVGContainer) => {
    const group = canvas.symbol();
    const s = inkStroke(SW);
    const hexR = 16;
    // Point-up hex grid: NE neighbor offset shares lower hex NE edge with upper hex SW edge.
    const neighborDx = (hexR * Math.sqrt(3)) / 2;
    const neighborDy = (hexR * 3) / 2;
    const midX = 50;
    const midY = 50;
    const lowCx = midX - neighborDx / 2;
    const lowCy = midY + neighborDy / 2;
    const highCx = midX + neighborDx / 2;
    const highCy = midY - neighborDy / 2;
    group
        .polygon(hexPolygonPoints(lowCx, lowCy, hexR))
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(s);
    group
        .polygon(hexPolygonPoints(highCx, highCy, hexR))
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(s);
    group
        .line(lowCx - 7, lowCy - 2, lowCx + 7, lowCy - 2)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(s);
    group
        .line(lowCx - 7, lowCy + 4, lowCx + 7, lowCy + 4)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(s);
    group
        .circle(14)
        .center(highCx, highCy)
        .attr("data-slot-fill", "fill")
        .fill(INK);
    return finishMark(group);
});

registerSleepersGlyph("militia", (canvas: SVGContainer) => {
    const group = canvas.symbol();
    const cx = 50;
    const cy = 50;
    const orbit = 20;
    for (let i = 0; i < 6; i++) {
        const deg = 60 * i - 90;
        const rad = (deg * Math.PI) / 180;
        inkDot(group, cx + orbit * Math.cos(rad), cy + orbit * Math.sin(rad), 6.5);
    }
    group
        .circle(15)
        .center(cx, cy)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(inkStroke(SW_HEAVY));
    return finishMark(group);
});

registerSleepersGlyph("police", (canvas: SVGContainer) => {
    const group = canvas.symbol();
    const y = 58;
    const dotR = 7;
    const s = inkStroke(SW);
    inkDot(group, 28, y, dotR);
    inkDot(group, 72, y, dotR);
    group
        .circle(dotR * 2)
        .center(50, y)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(s);
    inkX(group, 50, y, dotR * 0.58, SW_SABOTEUR);
    const arcY = y - dotR - 11;
    const jumpCtrlY = 24;
    const endX = 72;
    const endY = arcY;
    const tanX = endX - 50;
    const tanY = endY - jumpCtrlY;
    const headLen = 12;
    const headHalf = 6;
    const tLen = Math.hypot(tanX, tanY) || 1;
    const tipX = endX + (tanX / tLen) * headLen;
    const tipY = endY + (tanY / tLen) * headLen;
    group
        .path(`M 28 ${arcY} Q 50 ${jumpCtrlY} ${endX} ${endY}`)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke({ ...inkStroke(SW_HEAVY), linecap: "butt" });
    inkArrowhead(group, tipX, tipY, tanX, tanY, headLen, headHalf);
    return finishMark(group);
});

registerSleepersGlyph("recruiter", (canvas: SVGContainer) => {
    const group = canvas.symbol();
    const s = inkStroke(SW_HEAVY);
    const cx = 36;
    const cy = 50;
    const arm = 10;
    group
        .line(cx - arm, cy, cx + arm, cy)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(s);
    group
        .line(cx, cy - arm, cx, cy + arm)
        .attr("data-slot-stroke", "fill")
        .fill("none")
        .stroke(s);
    inkDot(group, 65, cy, 9);
    return finishMark(group);
});

registerSleepersGlyph("ringleader", (canvas: SVGContainer) => {
    const group = canvas.symbol();
    const s = inkStroke(SW);
    for (const cx of [36, 64]) {
        group
            .circle(22)
            .center(cx, 50)
            .attr("data-slot-stroke", "fill")
            .fill("none")
            .stroke(s);
        inkDot(group, cx, 50, 5.5);
    }
    return finishMark(group);
});

registerSleepersGlyph("saboteur", (canvas: SVGContainer) => {
    const group = canvas.symbol();
    const cx = 50;
    const cy = 50;
    const orbit = 17;
    saboteurCell(group, cx, cy);
    for (let i = 0; i < 6; i++) {
        const deg = 60 * i - 90;
        const rad = (deg * Math.PI) / 180;
        saboteurCell(group, cx + orbit * Math.cos(rad), cy + orbit * Math.sin(rad));
    }
    return finishMark(group);
});

registerSleepersGlyph("scientist", (canvas: SVGContainer) => {
    const group = canvas.symbol();
    const y = 50;
    const xs = [22, 36, 50, 64, 78];
    for (const x of xs) {
        inkDot(group, x, y, 6);
    }
    return finishMark(group);
});

export const SleepersSheet = sheet;