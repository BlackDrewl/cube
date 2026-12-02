import { describe, expect, it } from "vitest";
import { NORMAL, STICKERS } from "../cube/cube";
import { cross, dot, scale, type Vec3 } from "../cube/vec";
import { dragTurn } from "./dragTurn";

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
    expect(dragTurn([1, 1, 1], [0, 0, 1], [0, 1, 0])).toEqual({ face: "R", direction: 1 });
  });

  it("turns U anticlockwise when the front's top row is dragged right", () => {
    expect(dragTurn([0, 1, 1], [0, 0, 1], [1, 0, 0])).toEqual({ face: "U", direction: -1 });
  });

  it("leaves middle slices alone", () => {
    expect(dragTurn([0, 1, 1], [0, 0, 1], [0, 1, 0])).toBeNull();
  });

  it("moves every sticker the way it was dragged", () => {
    for (const { position, normal } of STICKERS) {
      const sticker = [position[0] + normal[0] / 2, position[1] + normal[1] / 2, position[2] + normal[2] / 2] as Vec3;
      const onSide = AXES.filter((a) => dot(a, normal) === 0);
      const turns = onSide.map((along) => ({ along, turn: dragTurn(position, normal, along) }));
      const inMiddle = position.filter((n) => n === 0).length;
      // Corners can turn either way, edges one way, centres only in the middle.
      expect(turns.filter(({ turn }) => turn).length).toBe([4, 2, 0][inMiddle]);

      for (const { along, turn } of turns) {
        if (!turn) continue;
        // A clockwise turn about n moves a point p along -n × p.
        const moves = scale(cross(NORMAL[turn.face], sticker), -turn.direction);
        expect(dot(moves, along)).toBeGreaterThan(0);
      }
    }
  });
});
