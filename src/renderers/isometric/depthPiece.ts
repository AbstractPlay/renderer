import { StrokeData, Svg } from "@svgdotjs/svg.js";
import { IsoPiece, Colourfuncs } from "../../schemas/schema.js";
import { generateCubes, CubeFaceFills } from "./cubes.js";
import { permuteCubeFacesForProjection, effectiveCubeYaw } from "./cubeOrientation.js";
import { generateCylinders } from "./cylinders.js";
import { generateCones } from "./cones.js";
import { generateHexes } from "./hexes.js";
import { generatePyramids } from "./pyramids.js";
import { resolvePyramidDims, isPyramidPiece } from "./pyramidDims.js";
import { ISO_PROJECTION_PRESETS, IsoProjectionParams } from "./projection.js";
import {
    depthBucketIndex,
    depthToNormalized,
    ISO_DEPTH_SHADE_STRENGTH,
    isoDepthModulate,
    isoShadeFace,
    isoShadeFaces,
    IsoFaceFills,
} from "./shading.js";
import { isMultiFaceCube, isoPieceHeight } from "./stack.js";
import { effectiveRotatedPiece, generateIsoLintelOrSpacer } from "./pieceSymbols.js";
import { boardHexOrientation, isSpacerPiece, parseLintelPiece } from "./lintels.js";
import {
    applyIsoPieceFaceOpacity,
    applyIsoPieceFillOpacity,
    isoPieceOpacity,
    opacityCacheSuffix,
} from "./isoPieceOpacity.js";

export type IsoOverlayApplier = (idSymbol: string, pc: IsoPiece, effectiveYaw: number) => void;

type ResolveColourFn = (colour: string | number | Colourfuncs, fallback?: string) => string;

const modulateFaceFills = (
    fills: IsoFaceFills,
    normalizedDepth: number,
    strength: number = ISO_DEPTH_SHADE_STRENGTH,
): CubeFaceFills => ({
    top: { color: isoDepthModulate(fills.top, normalizedDepth, strength) },
    left: { color: isoDepthModulate(fills.left, normalizedDepth, strength) },
    right: { color: isoDepthModulate(fills.right, normalizedDepth, strength) },
});

const generateDepthShadedSymbol = (opts: {
    rootSvg: Svg;
    shadedId: string;
    pc: IsoPiece;
    yaw: number;
    numRotations: number;
    normalizedDepth: number;
    pieceStroke: StrokeData;
    resolveColour: ResolveColourFn;
    projection?: IsoProjectionParams;
    overlayApplier?: IsoOverlayApplier;
}): void => {
    const { rootSvg, shadedId, pc, yaw, numRotations, normalizedDepth, pieceStroke, resolveColour } = opts;
    const projection = opts.projection ?? ISO_PROJECTION_PRESETS.iso;
    const effPiece = effectiveRotatedPiece(pc.piece, numRotations);
    const effectiveYaw = effectiveCubeYaw(yaw, numRotations * 90);
    const fillOpacity = isoPieceOpacity(pc);

    const finish = (): void => {
        opts.overlayApplier?.(shadedId, pc, effectiveYaw);
    };

    if (isMultiFaceCube(pc)) {
        const effectiveYawFace = effectiveCubeYaw(yaw, numRotations * 90);
        const visible = permuteCubeFacesForProjection(pc.faces, effectiveYawFace, projection);
        const top = resolveColour(visible.top, "#000") as string;
        const left = resolveColour(visible.left, "#000") as string;
        const right = resolveColour(visible.right, "#000") as string;
        const faceFills: CubeFaceFills = applyIsoPieceFaceOpacity({
            top: { color: isoDepthModulate(isoShadeFace(top, "top"), normalizedDepth) },
            left: { color: isoDepthModulate(isoShadeFace(left, "left"), normalizedDepth) },
            right: { color: isoDepthModulate(isoShadeFace(right, "right"), normalizedDepth) },
        }, fillOpacity);
        generateCubes({
            rootSvg,
            projection,
            heights: [isoPieceHeight(pc)],
            stroke: pieceStroke,
            fill: faceFills.top,
            faceFills,
            idSymbol: shadedId,
        });
        finish();
        return;
    }

    if (isSpacerPiece(pc.piece) || parseLintelPiece(pc.piece) !== null) {
        const spacerFill = { color: "transparent" };
        const fills = isSpacerPiece(pc.piece)
            ? { top: spacerFill, left: spacerFill, right: spacerFill }
            : applyIsoPieceFaceOpacity(
                modulateFaceFills(
                    isoShadeFaces(resolveColour((pc as { colour: string }).colour, "#000") as string),
                    normalizedDepth,
                ),
                fillOpacity,
            );
        generateIsoLintelOrSpacer({
            rootSvg,
            piece: pc.piece,
            projection,
            heights: [isoPieceHeight(pc)],
            stroke: pieceStroke,
            fill: fills.top,
            faceFills: fills,
            idSymbol: shadedId,
            numRotations,
        });
        if (!isSpacerPiece(pc.piece)) {
            finish();
        }
        return;
    }

    if (!("colour" in pc)) {
        throw new Error(`Legend entry for depth shading is missing colour.`);
    }

    const base = resolveColour(pc.colour, "#000") as string;
    const fills = applyIsoPieceFaceOpacity(modulateFaceFills(isoShadeFaces(base), normalizedDepth), fillOpacity);

    if (effPiece === "cube") {
        generateCubes({ rootSvg, projection, heights: [isoPieceHeight(pc)], stroke: pieceStroke, fill: fills.top, faceFills: fills, idSymbol: shadedId });
    } else if (effPiece === "cylinder") {
        generateCylinders({ rootSvg, projection, heights: [isoPieceHeight(pc)], stroke: pieceStroke, fill: fills.top, faceFills: fills, idSymbol: shadedId });
    } else if (effPiece === "cone") {
        generateCones({ rootSvg, projection, heights: [isoPieceHeight(pc)], stroke: pieceStroke, fill: fills.top, faceFills: fills, idSymbol: shadedId });
    } else if (effPiece === "pyramid" && isPyramidPiece(pc)) {
        generatePyramids({
            rootSvg,
            projection,
            dims: [resolvePyramidDims(pc)],
            stroke: pieceStroke,
            fill: applyIsoPieceFillOpacity({ color: base }, fillOpacity),
            baseHex: base,
            modulateColor: (colour) => isoDepthModulate(colour, normalizedDepth),
            idSymbol: shadedId,
        });
    } else if (effPiece === "hexp" || effPiece === "hexf") {
        generateHexes({
            rootSvg,
            projection,
            heights: [isoPieceHeight(pc)],
            stroke: pieceStroke,
            fill: fills.top,
            faceFills: fills,
            idSymbol: shadedId,
            orientation: boardHexOrientation(numRotations),
        });
    } else {
        throw new Error(`Unrecognized isoPiece type "${effPiece}" for depth shading.`);
    }
    finish();
};

/**
 * Return a depth-shaded symbol id for board placement, generating and caching the symbol
 * in defs on first use.
 */
export const resolveDepthShadedPieceId = (opts: {
    rootSvg: Svg;
    glyph: string;
    pieceId: string;
    yaw: number;
    legend: { [k: string]: IsoPiece };
    depth: number;
    minDepth: number;
    maxDepth: number;
    numRotations: number;
    pieceStroke: StrokeData;
    resolveColour: ResolveColourFn;
    projection?: IsoProjectionParams;
    overlayApplier?: IsoOverlayApplier;
}): string => {
    const normalizedDepth = depthToNormalized(opts.depth, opts.minDepth, opts.maxDepth);
    const bucket = depthBucketIndex(normalizedDepth);
    const pc = opts.legend[opts.glyph];
    const fillOpacity = pc !== undefined ? isoPieceOpacity(pc) : 1;
    const shadedId = `${opts.pieceId}__db${bucket}${opacityCacheSuffix(fillOpacity)}`;
    if (opts.rootSvg.findOne(`#${shadedId}`) !== null) {
        return shadedId;
    }
    if (pc === undefined) {
        return opts.pieceId;
    }
    generateDepthShadedSymbol({
        rootSvg: opts.rootSvg,
        shadedId,
        pc,
        yaw: opts.yaw,
        numRotations: opts.numRotations,
        normalizedDepth,
        pieceStroke: opts.pieceStroke,
        resolveColour: opts.resolveColour,
        projection: opts.projection,
        overlayApplier: opts.overlayApplier,
    });
    return shadedId;
};
