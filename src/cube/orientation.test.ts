import { describe, expect, it } from "vitest";
import { formatMoves, parseMoves } from "./notation";
import { orientMoves, viewFrame } from "./orientation";

const UP = [0, 1, 0] as const;

describe("viewFrame", () => {
  it("matches the notation when you face the front", () => {
    expect(viewFrame([0, 0, 1], UP)).toEqual({ F: "F", B: "B", U: "U", D: "D", R: "R", L: "L" });
  });

  it("makes the back side your R after walking round to face the right side", () => {
    expect(viewFrame([1, 0, 0], UP)).toEqual({ F: "R", B: "L", U: "U", D: "D", R: "B", L: "F" });
  });

  it("follows the cube when you look at it upside down", () => {
    expect(viewFrame([0, 0, 1], [0, -1, 0])).toEqual({ F: "F", B: "B", U: "D", D: "U", R: "L", L: "R" });
  });

  it("snaps to the nearest side from an angled view", () => {
    // Slightly above and to the right of the front, the usual starting camera.
    expect(viewFrame([0.55, 0.45, 0.7], [-0.3, 0.9, -0.3])).toEqual({ F: "F", B: "B", U: "U", D: "D", R: "R", L: "L" });
  });

  it("picks a top side when looking straight down", () => {
    const frame = viewFrame([0, 1, 0], [0, 0, -1]);
    expect(frame).toEqual({ F: "U", B: "D", U: "B", D: "F", R: "R", L: "L" });
  });
});

describe("orientMoves", () => {
  it("turns R into the side that is on your right", () => {
    const frame = viewFrame([1, 0, 0], UP);
    expect(orientMoves(parseMoves("R U F'"), frame)).toEqual(parseMoves("B U R'"));
  });

  it("keeps middle slices in the middle, turning like the side they follow", () => {
    const frame = viewFrame([1, 0, 0], UP);
    expect(formatMoves(orientMoves(parseMoves("M E S"), frame))).toBe("S E M'");
  });
});
