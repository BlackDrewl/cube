import { describe, expect, it } from "vitest";
import { NORMAL, STICKERS } from "../cube/cube";
import { cross, dot, scale, type Vec3 } from "../cube/vec";
import { dragTurn, spotAt } from "./dragTurn";

const AXES: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

describe("dragTurn", () => {
  it("turns R clockwise when the front's right column is dragged up", () => {
    expect(dragTurn([1, 1, 1], [0, 0, 1], [0, 1, 0])).toEqual({ layer: { face: "R" }, direction: 1 });
  });

  it("turns U anticlockwise when the front's top row is dragged right", () => {
    expect(dragTurn([0, 1, 1], [0, 0, 1], [1, 0, 0])).toEqual({ layer: { face: "U" }, direction: -1 });
  });

  it("turns the middle layer when the front's middle column is dragged up", () => {
    // L's middle turning anticlockwise is M', which lifts the front's middle column.
    expect(dragTurn([0, 1, 1], [0, 0, 1], [0, 1, 0])).toEqual({ layer: { face: "L", middle: true }, direction: -1 });
  });

  it("moves every sticker the way it was dragged", () => {
    for (const { position, normal } of STICKERS) {
      const sticker = [position[0] + normal[0] / 2, position[1] + normal[1] / 2, position[2] + normal[2] / 2] as Vec3;
      const onSide = AXES.filter((a) => dot(a, normal) === 0);
      for (const along of onSide) {
        const turn = dragTurn(position, normal, along);
        // The turned layer has to contain the block that was dragged.
        expect(Math.abs(dot(position, NORMAL[turn.layer.face]))).toBe(turn.layer.middle ? 0 : 1);
        // A clockwise turn about n moves a point p along -n × p.
        const moves = scale(cross(NORMAL[turn.layer.face], sticker), -turn.direction);
        expect(dot(moves, along)).toBeGreaterThan(0);
      }
    }
  });
});

describe("spotAt", () => {
  it("finds the sticker under a point on the outside", () => {
    expect(spotAt([1.48, 0.2, -0.9])).toEqual({ grid: [1, 0, -1], normal: [1, 0, 0] });
    expect(spotAt([-0.3, -1.48, 1.1])).toEqual({ grid: [0, -1, 1], normal: [0, -1, 0] });
  });

  it("counts the black gaps and edges as the nearest sticker", () => {
    expect(spotAt([0.49, 1.48, 0])).toEqual({ grid: [0, 1, 0], normal: [0, 1, 0] });
    expect(spotAt([1.45, 1.48, 1.4])).toEqual({ grid: [1, 1, 1], normal: [0, 1, 0] });
  });
});
