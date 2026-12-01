import { describe, expect, it } from "vitest";
import { FACES, applyMoves, solved, type Cube, type Face } from "../cube/cube";
import { parseMoves } from "../cube/notation";
import { createTurner } from "./turner";

const after = (alg: string) => applyMoves(solved(), parseMoves(alg));

function setup(isInstant?: () => boolean) {
  const angles = new Map<Face, number>(FACES.map((f) => [f, 0]));
  const screen = { cube: [] as Cube };
  const turner = createTurner(
    {
      show: (cube) => void (screen.cube = cube),
      turnLayer: (face, angle) => void angles.set(face, angle),
    },
    isInstant,
  );
  const rotated = () => FACES.filter((f) => Math.abs(angles.get(f) ?? 0) > 1e-9);
  return { turner, angles, screen, rotated, play: (alg: string, now: number) => turner.play(parseMoves(alg), now) };
}

describe("turner", () => {
  it("changes the real cube straight away", () => {
    const { turner, play } = setup();
    play("R U R' U'", 0);
    expect(turner.state).toEqual(after("R U R' U'"));
  });

  it("starts where the layer was, eases through, and ends at rest", () => {
    const { turner, angles, rotated, play } = setup();
    play("R", 0);
    expect(angles.get("R")).toBeCloseTo(-Math.PI / 2);

    turner.update(60);
    expect(angles.get("R")).toBeGreaterThan(-Math.PI / 2);
    expect(angles.get("R")).toBeLessThan(0);

    turner.update(120);
    expect(rotated()).toEqual([]);
  });

  it("turns primes the other way and doubles twice as far", () => {
    const prime = setup();
    prime.play("R'", 0);
    expect(prime.angles.get("R")).toBeCloseTo(Math.PI / 2);

    const double = setup();
    double.play("R2", 0);
    expect(double.angles.get("R")).toBeCloseTo(-Math.PI);
  });

  it("shows a sequence one move at a time", () => {
    const { turner, screen, rotated, play } = setup();
    play("R U", 0);
    turner.update(60);
    expect(rotated()).toEqual(["R"]);
    expect(screen.cube).toEqual(after("R"));

    turner.update(150);
    expect(rotated()).toEqual(["U"]);
    expect(screen.cube).toEqual(after("R U"));
  });

  it("jumps to the end of a turn when a new move comes in", () => {
    const { turner, screen, rotated, play } = setup();
    play("R U F", 0);
    turner.update(50);
    play("L", 60);
    expect(rotated()).toEqual(["L"]);
    expect(screen.cube).toEqual(after("R U F L"));
    expect(turner.state).toEqual(after("R U F L"));
  });

  it("catches up in one frame after the tab was in the background", () => {
    const { turner, screen, rotated, play } = setup();
    play("R U F2 L'", 0);
    turner.update(60_000);
    expect(rotated()).toEqual([]);
    expect(screen.cube).toEqual(after("R U F2 L'"));
  });

  it("copes with a frame timestamp from just before the key press", () => {
    const { turner, angles, play } = setup();
    play("R", 100);
    turner.update(95);
    expect(angles.get("R")).toBeCloseTo(-Math.PI / 2);
  });

  it("skips the animation when asked to", () => {
    const { screen, rotated, play } = setup(() => true);
    play("R U", 0);
    expect(rotated()).toEqual([]);
    expect(screen.cube).toEqual(after("R U"));
  });

  it("resets to solved in the middle of a turn", () => {
    const { turner, screen, rotated, play } = setup();
    play("R U", 0);
    turner.update(60);
    turner.reset();
    expect(rotated()).toEqual([]);
    expect(screen.cube).toEqual(solved());
  });
});
