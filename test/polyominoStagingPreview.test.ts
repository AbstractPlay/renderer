import { expect } from "chai";
import "mocha";
import { SVG, registerWindow, type Svg } from "@svgdotjs/svg.js";
import { createSVGWindow } from "svgdom";
import { POLYHEX_ICON_STROKE_PAD } from "../src/common/polyhexGeometry.js";
import { polymatrixHexCellGeometries, polymatrixHexExteriorStrokeWidth, polymatrixHexLayoutBox } from "../src/common/polymatrixHex.js";
import { render, type APRenderRep } from "../src/index.js";
import type { PolymatrixHex } from "../src/schemas/schema.js";

const makeDraw = (): Svg => {
    const window = createSVGWindow();
    const document = window.document;
    registerWindow(window, document);
    return SVG(document.documentElement) as Svg;
};

const isoPieces5 = [
    [[], [], [], []],
    [[], [], [], [], []],
    [[], [], [], [], [], []],
    [[], [], [], [], []],
    [[], [], [], []],
] as APRenderRep["pieces"];

const stagePoly: PolymatrixHex = [
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
];

/** Playground `niche-polyhex` staging tromino (glyphs on cells). */
const p3bStagePoly: PolymatrixHex = [
    [1, 0, { fill: 1, glyph: "MINOR_DOT" }],
    [0, 1, { fill: 1, glyph: "MINOR_DOT" }],
    [1, 1, { fill: 1, glyph: "PUNCT_DOT" }],
];

function isoHexPolyominoStagingRep(overrides: Partial<APRenderRep> = {}): APRenderRep {
    const areas = overrides.areas ?? [
        {
            type: "polyomino" as const,
            label: "Staging",
            lattice: "hex" as const,
            matrix: stagePoly,
        },
        {
            type: "pieces" as const,
            label: "Hand",
            width: 4,
            pieces: ["T", "T", "T"],
        },
    ];
    return {
        renderer: "isometric",
        board: { style: "hex-of-hex", minWidth: 4, maxWidth: 6, projection: "shallow" },
        legend: {
            T: stagePoly,
        },
        pieces: isoPieces5,
        areas,
        ...overrides,
    };
}

function stagingPreviewFlatNode(draw: Svg): Svg | null {
    return draw.findOne("[data-staging-flat]") as Svg | null;
}

function affineD(node: Svg | null): string | undefined {
    if (node === null) {
        return undefined;
    }
    const t = node.transform();
    const x = t as { a?: number; b?: number; c?: number; d?: number; e?: number; f?: number };
    return [x.a, x.b, x.c, x.d, x.e, x.f].map((n) => (n ?? 0).toFixed(4)).join(",");
}

/** Default render cellsize matches renderer baseline for this fixture family. */
const HEX_POLY_CELL = 50;

function parseSvgPathPoints(d: string): { x: number; y: number }[] {
    const tokens = d.match(/[MLZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi);
    if (tokens === null) {
        return [];
    }
    const out: { x: number; y: number }[] = [];
    let i = 0;
    while (i < tokens.length) {
        const t = tokens[i]!;
        if (t === "M" || t === "L") {
            i += 1;
            const x = Number(tokens[i]);
            const y = Number(tokens[i + 1]);
            if (Number.isFinite(x) && Number.isFinite(y)) {
                out.push({ x, y });
            }
            i += 2;
        } else if (t === "Z" || t === "z") {
            i += 1;
        } else {
            const x = Number(t);
            const y = Number(tokens[i + 1]);
            if (Number.isFinite(x) && Number.isFinite(y)) {
                out.push({ x, y });
            }
            i += 2;
        }
    }
    return out;
}

function assertStagingPathInsideViewBox(draw: Svg, matrix: PolymatrixHex): void {
    const root = draw.findOne("[data-staging-projection]") as Svg | null;
    const flatGroup = stagingPreviewFlatNode(draw);
    expect(root).to.not.equal(null);
    expect(flatGroup).to.not.equal(null);
    const vb = root!.viewbox();
    const tr = flatGroup!.transform() as { a: number; b: number; c: number; d: number; e: number; f: number };
    const path = flatGroup!.findOne("path") as Svg | null;
    expect(path, "exterior path").to.not.equal(null);
    const d = path!.attr("d") as string;
    const pts = parseSvgPathPoints(d);
    expect(pts.length).to.be.greaterThan(2);
    const layout = polymatrixHexLayoutBox(matrix, HEX_POLY_CELL, false);
    const strokeW = polymatrixHexExteriorStrokeWidth(matrix, layout, HEX_POLY_CELL, 2);
    const slack = strokeW + POLYHEX_ICON_STROKE_PAD;
    for (const p of pts) {
        const q = {
            x: tr.a * p.x + tr.c * p.y + tr.e,
            y: tr.b * p.x + tr.d * p.y + tr.f,
        };
        expect(q.x, `path x=${q.x}`).to.be.at.least(-slack);
        expect(q.x).to.be.at.most(vb.width + slack);
        expect(q.y, `path y=${q.y}`).to.be.at.least(-slack);
        expect(q.y).to.be.at.most(vb.height + slack);
    }
}

function assertStagingVerticesInsideViewBox(draw: Svg, matrix: PolymatrixHex, flat = false): void {
    const root = draw.findOne("[data-staging-projection]") as Svg | null;
    const flatGroup = stagingPreviewFlatNode(draw);
    expect(root).to.not.equal(null);
    expect(flatGroup).to.not.equal(null);
    const vb = root!.viewbox();
    const tr = flatGroup!.transform() as { a: number; b: number; c: number; d: number; e: number; f: number };
    const layout = polymatrixHexLayoutBox(matrix, HEX_POLY_CELL, flat);
    const geoms = polymatrixHexCellGeometries(matrix, HEX_POLY_CELL, flat);
    const slack =
        POLYHEX_ICON_STROKE_PAD +
        polymatrixHexExteriorStrokeWidth(matrix, layout, HEX_POLY_CELL, 2) +
        1;
    for (const g of geoms) {
        for (const p of g.pts) {
            const lx = p.x - layout.minX;
            const ly = p.y - layout.minY;
            const q = {
                x: tr.a * lx + tr.c * ly + tr.e,
                y: tr.b * lx + tr.d * ly + tr.f,
            };
            expect(q.x, `vertex x=${q.x}`).to.be.at.least(-slack);
            expect(q.x).to.be.at.most(vb.width + slack);
            expect(q.y, `vertex y=${q.y}`).to.be.at.least(-slack);
            expect(q.y).to.be.at.most(vb.height + slack);
        }
    }
}

function firstBoardLabelTransform(draw: Svg): string | undefined {
    const text = draw.findOne("#labels text");
    return text?.attr("transform") as string | undefined;
}

describe("isometric hex polyomino staging preview", () => {
    it("snaps hex-of-hex board view so 120°/300° match their quarter-turn (90°/270°) layout", () => {
        const pairs: [number, number][] = [
            [120, 90],
            [300, 270],
        ];
        for (const [freestyle, quarter] of pairs) {
            const drawQ = makeDraw();
            render(isoHexPolyominoStagingRep(), { target: drawQ, staticAnimations: true, rotate: quarter });
            const drawF = makeDraw();
            render(isoHexPolyominoStagingRep(), { target: drawF, staticAnimations: true, rotate: freestyle });
            expect(firstBoardLabelTransform(drawF)).to.equal(firstBoardLabelTransform(drawQ));
        }
    });

    it("marks inline staging preview with projection and applies a composite transform to flat cluster", () => {
        const draw = makeDraw();
        render(isoHexPolyominoStagingRep(), { target: draw, staticAnimations: true });
        expect(draw.find('[id^="_polyomino-area-"]').length).to.equal(0);
        const stagingRoot = draw.findOne("[data-staging-projection]") as Svg | null;
        expect(stagingRoot, "staging preview root").to.not.equal(null);
        expect(stagingRoot!.attr("data-staging-projection")).to.be.a("string").and.not.equal("");
        const flat = stagingPreviewFlatNode(draw);
        expect(flat).to.not.equal(null);
        const d = affineD(flat);
        expect(d).to.not.equal(undefined);
        expect(d).to.not.equal("1.0000,0.0000,0.0000,1.0000,0.0000,0.0000");
        assertStagingVerticesInsideViewBox(draw, stagePoly);
    });

    it("does not project legend polymatrix icons in pieces areas", () => {
        const draw = makeDraw();
        render(isoHexPolyominoStagingRep(), { target: draw, staticAnimations: true });
        const handPiece = draw.findOne("#T") as Svg | null;
        expect(handPiece).to.not.equal(null);
        expect(handPiece!.attr("data-staging-projection")).to.equal(undefined);
        expect(stagingPreviewFlatNode(handPiece as unknown as Svg)).to.equal(null);
    });

    it("fits projected hex vertices inside staging viewBox at 90° board rotation", () => {
        const draw = makeDraw();
        render(isoHexPolyominoStagingRep(), { target: draw, staticAnimations: true, rotate: 90 });
        assertStagingVerticesInsideViewBox(draw, stagePoly);
    });

    it("fits P3b staging inside viewBox at 270° board rotation", () => {
        const draw = makeDraw();
        render(
            isoHexPolyominoStagingRep({
                legend: {
                    T: stagePoly,
                    PUNCT_DOT: { name: "circle", paint: { fill: "#111" }, scale: 0.35 },
                    MINOR_DOT: { name: "circle", paint: { fill: "#fff", stroke: "#111" }, scale: 0.3 },
                },
                areas: [
                    {
                        type: "polyomino",
                        label: "Staging",
                        lattice: "hex",
                        matrix: p3bStagePoly,
                    },
                    isoHexPolyominoStagingRep().areas![1]!,
                ],
            }),
            { target: draw, staticAnimations: true, rotate: 270 },
        );
        assertStagingVerticesInsideViewBox(draw, p3bStagePoly);
        assertStagingPathInsideViewBox(draw, p3bStagePoly);
    });

    it("keeps projected stroke margin inside staging viewBox at 90° and 270° (P3b)", () => {
        const p3bRep = isoHexPolyominoStagingRep({
            legend: {
                T: stagePoly,
                PUNCT_DOT: { name: "circle", paint: { fill: "#111" }, scale: 0.35 },
                MINOR_DOT: { name: "circle", paint: { fill: "#fff", stroke: "#111" }, scale: 0.3 },
            },
            areas: [
                {
                    type: "polyomino",
                    label: "Staging",
                    lattice: "hex",
                    matrix: p3bStagePoly,
                },
                isoHexPolyominoStagingRep().areas![1]!,
            ],
        });
        const layout = polymatrixHexLayoutBox(p3bStagePoly, HEX_POLY_CELL, false);
        const strokeW = polymatrixHexExteriorStrokeWidth(p3bStagePoly, layout, HEX_POLY_CELL, 2);
        const minMargin = strokeW * 3;
        for (const rot of [90, 270]) {
            const draw = makeDraw();
            render(p3bRep, { target: draw, staticAnimations: true, rotate: rot });
            const root = draw.findOne("[data-staging-projection]") as Svg;
            const flat = stagingPreviewFlatNode(draw)!;
            const vb = root.viewbox();
            const tr = flat.transform() as { a: number; b: number; c: number; d: number; e: number; f: number };
            const path = flat.findOne("path") as Svg;
            const pts = parseSvgPathPoints(path.attr("d") as string);
            let minX = Infinity;
            let maxX = -Infinity;
            let minY = Infinity;
            let maxY = -Infinity;
            for (const p of pts) {
                const q = { x: tr.a * p.x + tr.c * p.y + tr.e, y: tr.b * p.x + tr.d * p.y + tr.f };
                minX = Math.min(minX, q.x);
                maxX = Math.max(maxX, q.x);
                minY = Math.min(minY, q.y);
                maxY = Math.max(maxY, q.y);
            }
            expect(minX, `rot ${rot} left margin`).to.be.at.least(minMargin);
            expect(vb.width - maxX, `rot ${rot} right margin`).to.be.at.least(minMargin);
            expect(minY, `rot ${rot} top margin`).to.be.at.least(minMargin);
            expect(vb.height - maxY, `rot ${rot} bottom margin`).to.be.at.least(minMargin);
        }
    });

    it("fits P3b exterior path inside staging viewBox at 90° board rotation", () => {
        const draw = makeDraw();
        render(
            isoHexPolyominoStagingRep({
                legend: {
                    T: stagePoly,
                    PUNCT_DOT: { name: "circle", paint: { fill: "#111" }, scale: 0.35 },
                    MINOR_DOT: { name: "circle", paint: { fill: "#fff", stroke: "#111" }, scale: 0.3 },
                },
                areas: [
                    {
                        type: "polyomino",
                        label: "Staging",
                        lattice: "hex",
                        matrix: p3bStagePoly,
                    },
                    isoHexPolyominoStagingRep().areas![1]!,
                ],
            }),
            { target: draw, staticAnimations: true, rotate: 90 },
        );
        assertStagingVerticesInsideViewBox(draw, p3bStagePoly);
        assertStagingPathInsideViewBox(draw, p3bStagePoly);
    });

    it("fits P3b staging inside viewBox at 120° playground rotation (board snaps to 90°)", () => {
        const draw = makeDraw();
        render(
            isoHexPolyominoStagingRep({
                legend: {
                    T: stagePoly,
                    PUNCT_DOT: { name: "circle", paint: { fill: "#111" }, scale: 0.35 },
                    MINOR_DOT: { name: "circle", paint: { fill: "#fff", stroke: "#111" }, scale: 0.3 },
                },
                areas: [
                    {
                        type: "polyomino",
                        label: "Staging",
                        lattice: "hex",
                        matrix: p3bStagePoly,
                    },
                    isoHexPolyominoStagingRep().areas![1]!,
                ],
            }),
            { target: draw, staticAnimations: true, rotate: 120 },
        );
        assertStagingVerticesInsideViewBox(draw, p3bStagePoly);
        assertStagingPathInsideViewBox(draw, p3bStagePoly);
        const stagingRoot = draw.findOne("[data-staging-projection]") as Svg;
        expect(stagingRoot.attr("overflow")).to.equal("visible");
    });

    it("centers projected staging bounds in the preview viewBox at 0° and 90°", () => {
        const visibleCenter = (draw: Svg, matrix: PolymatrixHex): { x: number; y: number } => {
            const flat = stagingPreviewFlatNode(draw)!;
            const tr = flat.transform() as { a: number; b: number; c: number; d: number; e: number; f: number };
            const layout = polymatrixHexLayoutBox(matrix, HEX_POLY_CELL, false);
            const geoms = polymatrixHexCellGeometries(matrix, HEX_POLY_CELL, false);
            const glyphMargin = HEX_POLY_CELL * 0.45 / 2 + POLYHEX_ICON_STROKE_PAD + 2;
            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            const include = (lx: number, ly: number): void => {
                const x = tr.a * lx + tr.c * ly + tr.e;
                const y = tr.b * lx + tr.d * ly + tr.f;
                minX = Math.min(minX, x);
                minY = Math.min(minY, y);
                maxX = Math.max(maxX, x);
                maxY = Math.max(maxY, y);
            };
            for (const g of geoms) {
                for (const p of g.pts) {
                    include(p.x - layout.minX, p.y - layout.minY);
                }
                const lx = g.cx - layout.minX;
                const ly = g.cy - layout.minY;
                include(lx - glyphMargin, ly);
                include(lx + glyphMargin, ly);
                include(lx, ly - glyphMargin);
                include(lx, ly + glyphMargin);
            }
            return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
        };

        const draw0 = makeDraw();
        render(isoHexPolyominoStagingRep(), { target: draw0, staticAnimations: true });
        const vb0 = (draw0.findOne("[data-staging-projection]") as Svg).viewbox();
        const c0 = visibleCenter(draw0, stagePoly);

        const draw90 = makeDraw();
        render(isoHexPolyominoStagingRep(), { target: draw90, staticAnimations: true, rotate: 90 });
        const vb90 = (draw90.findOne("[data-staging-projection]") as Svg).viewbox();
        const c90 = visibleCenter(draw90, stagePoly);

        expect(vb0.width).to.equal(vb0.height);
        expect(vb90.width).to.equal(vb90.height);
        expect(Math.abs(c0.x - vb0.width / 2)).to.be.lessThan(4);
        expect(Math.abs(c0.y - vb0.height / 2)).to.be.lessThan(4);
        expect(Math.abs(c90.x - vb90.width / 2)).to.be.lessThan(4);
        expect(Math.abs(c90.y - vb90.height / 2)).to.be.lessThan(4);
    });

    it("changes preview transform when board view rotates", () => {
        const draw0 = makeDraw();
        render(isoHexPolyominoStagingRep({ options: [] }), { target: draw0, staticAnimations: true });
        const d0 = affineD(stagingPreviewFlatNode(draw0));

        const draw90 = makeDraw();
        render(isoHexPolyominoStagingRep(), { target: draw90, staticAnimations: true, rotate: 90 });
        const d90 = affineD(stagingPreviewFlatNode(draw90));

        expect(d0).to.not.equal(d90);
    });

    it("keeps staging band on screen when board view rotates", () => {
        const draw0 = makeDraw();
        render(isoHexPolyominoStagingRep(), { target: draw0, staticAnimations: true });
        const vb0 = draw0.viewbox();
        const draw90 = makeDraw();
        render(isoHexPolyominoStagingRep(), { target: draw90, staticAnimations: true, rotate: 90 });
        const vb90 = draw90.viewbox();
        expect(Math.abs(vb0.x - vb90.x)).to.be.lessThan(25);
        const band90 = draw90.findOne("#_polyomino0") as Svg | null;
        expect(band90).to.not.equal(null);
        expect(band90!.rbox(draw90).x2).to.be.lessThan(vb90.x + vb90.width + 5);
    });

    it("does not widen auto viewBox left edge from projected polyomino staging", () => {
        const drawNoPoly = makeDraw();
        render(isoHexPolyominoStagingRep({ areas: [isoHexPolyominoStagingRep().areas![1]!] }), {
            target: drawNoPoly,
            staticAnimations: true,
        });
        const drawWithPoly = makeDraw();
        render(isoHexPolyominoStagingRep(), { target: drawWithPoly, staticAnimations: true });
        const vbNo = drawNoPoly.viewbox();
        const vbWith = drawWithPoly.viewbox();
        expect(vbWith.x - vbNo.x).to.be.lessThan(5);
        expect(vbWith.x).to.be.greaterThan(-250);
        expect(drawWithPoly.find('[id^="_polyomino-area-"]').length).to.equal(0);
    });

    it("honours rotateWithBoard false on preview content only", () => {
        const drawOn = makeDraw();
        render(isoHexPolyominoStagingRep(), { target: drawOn, staticAnimations: true, rotate: 90 });
        const drawOff = makeDraw();
        render(
            isoHexPolyominoStagingRep({
                areas: [
                    {
                        type: "polyomino",
                        label: "Staging",
                        lattice: "hex",
                        matrix: stagePoly,
                        rotateWithBoard: false,
                    },
                    {
                        type: "pieces",
                        label: "Hand",
                        width: 4,
                        pieces: ["T", "T", "T"],
                    },
                ],
            }),
            { target: drawOff, staticAnimations: true, rotate: 90 },
        );
        const dOn = affineD(stagingPreviewFlatNode(drawOn));
        const dOff = affineD(stagingPreviewFlatNode(drawOff));
        expect(dOn).to.not.equal(dOff);
    });
});