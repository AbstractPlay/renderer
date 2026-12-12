import { GridPoints, IGeneratorArgs } from "./_base.js";
import { hexRect } from "./hexRect.js";

/**
 * Generates a hexagonal field of center points that will accommodate hexagons.
 *
 * @param args - Generator options
 * @returns Map of x,y coordinates to row/column locations
 */
export const hexSlanted = (args: IGeneratorArgs): GridPoints => {
    return hexRect({ ...args, layout: "slanted" });
};
