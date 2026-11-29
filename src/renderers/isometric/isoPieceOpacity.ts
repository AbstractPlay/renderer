import type { FillData } from "@svgdotjs/svg.js";
import type { IsoPiece } from "../../schemas/schema.js";
import type { CubeFaceFills } from "./cubes.js";

/** Face fill opacity on coloured `isoPiece` legend entries (0–1); strokes and top overlays stay opaque. */
export const isoPieceOpacity = (pc: IsoPiece): number => {
    if ("opacity" in pc && typeof pc.opacity === "number" && Number.isFinite(pc.opacity)) {
        return Math.max(0, Math.min(1, pc.opacity));
    }
    return 1;
};

export const applyIsoPieceFillOpacity = (fill: FillData, opacity: number): FillData => {
    if (opacity >= 1) {
        return fill;
    }
    return { ...fill, opacity };
};

/** Opacity multiplier shared across top/left/right face fills, if any face defines it. */
export const readFaceFillsOpacity = (faces: CubeFaceFills): number | undefined => {
    const top = faces.top.opacity;
    if (top !== undefined) {
        return top;
    }
    const left = faces.left.opacity;
    if (left !== undefined) {
        return left;
    }
    return faces.right.opacity;
};

export const applyIsoPieceFaceOpacity = (faces: CubeFaceFills, opacity: number): CubeFaceFills => {
    if (opacity >= 1) {
        return faces;
    }
    return {
        top: applyIsoPieceFillOpacity(faces.top, opacity),
        left: applyIsoPieceFillOpacity(faces.left, opacity),
        right: applyIsoPieceFillOpacity(faces.right, opacity),
    };
};

/** Suffix for depth-shaded def ids when fill opacity differs from 1. */
export const opacityCacheSuffix = (opacity: number): string => {
    if (opacity >= 1) {
        return "";
    }
    return `__o${opacity.toString().replace(".", "_")}`;
};