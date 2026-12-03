import { describe, expect, it } from "vitest";
import { FACES, STICKERS, applyMoves, invertMoves, isSolved, simplifyMoves, solved, type Cube, type Face } from "./cube";
import { formatMoves, parseMoves } from "./notation";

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

describe.each(["M", "E", "S"])("turning the middle slice %s", (slice) => {
  it("unsolves the cube", () => {
    expect(isSolved(run(slice))).toBe(false);
  });

  it("comes back to solved after 4 quarter turns", () => {
    expect(isSolved(run(`${slice} ${slice} ${slice} ${slice}`))).toBe(true);
  });

  it("is undone by its prime", () => {
    expect(isSolved(run(`${slice} ${slice}'`))).toBe(true);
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

describe("middle slice directions", () => {
  it("M turns like L, pulling the back's middle column onto the top", () => {
    expect(face(run("M"), "U")).toEqual(["U", "B", "U", "U", "B", "U", "U", "B", "U"]);
  });

  it("E turns like D, bringing the left's middle row round to the front", () => {
    expect(face(run("E"), "F").slice(3, 6)).toEqual(["L", "L", "L"]);
  });

  it("S turns like F, swinging the left's middle column onto the top's middle row", () => {
    expect(face(run("S"), "U").slice(3, 6)).toEqual(["L", "L", "L"]);
  });

  it("counts as solved when the whole cube has been turned over", () => {
    // R M' L' turns every layer together, which moves the centres but leaves each side one colour.
    expect(isSolved(run("R M' L'"))).toBe(true);
  });
});

describe("sequences", () => {
  const scramble = "R U2 F' L D2 B R' U F2 L' D B2 U' R2 F M E2 S'";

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

describe("simplifyMoves", () => {
  const simplify = (alg: string) => formatMoves(simplifyMoves(parseMoves(alg)));

  it("merges back-to-back turns of one layer", () => {
    expect(simplify("R R")).toBe("R2");
    expect(simplify("R R2")).toBe("R'");
  });

  it("drops turns that cancel, and keeps cancelling outwards", () => {
    expect(simplify("R R'")).toBe("");
    expect(simplify("R U U' R'")).toBe("");
    expect(simplify("F R2 R2 F")).toBe("F2");
  });

  it("keeps a side and its middle apart", () => {
    expect(simplify("L M")).toBe("L M");
  });

  it("never changes what the moves do", () => {
    const alg = "R R U U' F2 F2 M M B' B' D L L L";
    expect(run(formatMoves(simplifyMoves(parseMoves(alg))))).toEqual(run(alg));
  });
});
