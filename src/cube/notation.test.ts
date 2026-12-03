import { describe, expect, it } from "vitest";
import { formatMoves, parseMoves } from "./notation";

describe("parseMoves", () => {
  it("reads quarter, prime and double turns", () => {
    expect(parseMoves("R U' F2")).toEqual([
      { face: "R", turns: 1 },
      { face: "U", turns: 3 },
      { face: "F", turns: 2 },
    ]);
  });

  it("ignores extra spaces and accepts R2' as R2", () => {
    expect(parseMoves("  L   B2'  ")).toEqual([
      { face: "L", turns: 1 },
      { face: "B", turns: 2 },
    ]);
  });

  it("reads middle slices as the middle of the side they turn like", () => {
    expect(parseMoves("M E' S2")).toEqual([
      { face: "L", middle: true, turns: 1 },
      { face: "D", middle: true, turns: 3 },
      { face: "F", middle: true, turns: 2 },
    ]);
  });

  it("reads empty text as no moves", () => {
    expect(parseMoves("   ")).toEqual([]);
  });

  it.each(["X", "r", "R3", "RU", "R''"])("rejects %s", (token) => {
    expect(() => parseMoves(token)).toThrow(`Not a move: "${token}"`);
  });
});

describe("formatMoves", () => {
  it("writes moves back in standard notation", () => {
    const alg = "R U R' U' F2 B' M E' S2";
    expect(formatMoves(parseMoves(alg))).toBe(alg);
  });

  it("writes the middle of a side opposite a slice's own as that slice turned the other way", () => {
    expect(formatMoves([{ face: "R", middle: true, turns: 1 }])).toBe("M'");
    expect(formatMoves([{ face: "U", middle: true, turns: 2 }])).toBe("E2");
  });
});
