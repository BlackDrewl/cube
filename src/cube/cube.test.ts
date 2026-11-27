import { describe, expect, it } from "vitest";
import { FACES, STICKERS, applyMoves, invertMoves, isSolved, solved, type Cube, type Face } from "./cube";
import { parseMoves } from "./notation";

const run = (alg: string, cube: Cube = solved()) => applyMoves(cube, parseMoves(alg));
const face = (cube: Cube, f: Face) => cube.slice(FACES.indexOf(f) * 9, FACES.indexOf(f) * 9 + 9);
const countColours = (cube: Cube) => FACES.map((f) => cube.filter((c) => c === f).length);

describe("solved cube", () => {
  it("has 54 stickers, 9 of each colour, and counts as solved", () => {
    const cube = solved();
    expect(cube).toHaveLength(54);
    expect(countColours(cube)).toEqual([9, 9, 9, 9, 9, 9]);
    expect(isSolved(cube)).toBe(true);
  });

  it("gives every sticker its own place in 3D", () => {
    const places = new Set(STICKERS.map((s) => `${s.position}|${s.normal}`));
    expect(places.size).toBe(54);
  });
});

describe.each(FACES)("turning %s", (f) => {
  it("unsolves the cube", () => {
    expect(isSolved(run(f))).toBe(false);
  });

  it("comes back to solved after 4 quarter turns", () => {
    expect(isSolved(run(`${f} ${f} ${f} ${f}`))).toBe(true);
  });

  it("is undone by its prime", () => {
    expect(isSolved(run(`${f} ${f}'`))).toBe(true);
  });

  it("does the same as two quarter turns when doubled", () => {
    expect(run(`${f}2`)).toEqual(run(`${f} ${f}`));
  });
});

// These pin each turn's direction, which the round-trip tests above can't tell apart.
describe("turn directions", () => {
  it("R lifts the front's right column onto the top", () => {
    expect(face(run("R"), "U")).toEqual(["U", "U", "F", "U", "U", "F", "U", "U", "F"]);
  });

  it("U brings the right face's top row round to the front", () => {
    expect(face(run("U"), "F").slice(0, 3)).toEqual(["R", "R", "R"]);
  });

  it("F swings the left face's right column onto the top's bottom row", () => {
    expect(face(run("F"), "U").slice(6)).toEqual(["L", "L", "L"]);
  });
});

describe("sequences", () => {
  const scramble = "R U2 F' L D2 B R' U F2 L' D B2 U' R2 F";

  it("keeps 9 stickers of each colour", () => {
    expect(countColours(run(scramble))).toEqual([9, 9, 9, 9, 9, 9]);
  });

  it("is undone by its inverse", () => {
    const moves = parseMoves(scramble);
    expect(isSolved(applyMoves(applyMoves(solved(), moves), invertMoves(moves)))).toBe(true);
  });

  it("returns to solved after R U R' U' six times", () => {
    expect(isSolved(run("R U R' U' ".repeat(6)))).toBe(true);
    expect(isSolved(run("R U R' U' ".repeat(3)))).toBe(false);
  });

  it("returns to solved after the T-perm twice", () => {
    const tPerm = "R U R' U' R' F R2 U' R' U' R U R' F' ";
    expect(isSolved(run(tPerm))).toBe(false);
    expect(isSolved(run(tPerm.repeat(2)))).toBe(true);
  });
});
