import { describe, expect, it } from "vitest";
import { LAYERS, applyMoves, solved, type Cube, type Layer } from "../cube/cube";
import { parseMoves } from "../cube/notation";
import { createTurner } from "./turner";

const after = (alg: string) => applyMoves(solved(), parseMoves(alg));

function setup(isInstant?: () => boolean) {
  // Keyed "R" for a side's layer and "L middle" for a middle one.
  const name = (layer: Layer) => `${layer.face}${layer.middle ? " middle" : ""}`;
  const angles = new Map<string, number>(LAYERS.map((l) => [name(l), 0]));
  const screen = { cube: [] as Cube };
  const turner = createTurner(
    {
      show: (cube) => void (screen.cube = cube),
      turnLayer: (layer, angle) => void angles.set(name(layer), angle),
    },
    isInstant,
  );
  const rotated = () => [...angles].filter(([, angle]) => Math.abs(angle) > 1e-9).map(([layer]) => layer);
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

  it("holds a dragged layer without changing the cube", () => {
    const { turner, angles, play } = setup();
    play("U", 0);
    turner.hold({ face: "R" }, 0.3);
    expect(angles.get("R")).toBe(0.3);
    expect(turner.state).toEqual(after("U"));
  });

  it("finishes a running turn when a layer is grabbed", () => {
    const { turner, screen, rotated, play } = setup();
    play("R U", 0);
    turner.update(60);
    turner.hold({ face: "F" }, 0.1);
    expect(rotated()).toEqual(["F"]);
    expect(screen.cube).toEqual(after("R U"));
  });

  it("springs back when let go before an eighth of a turn", () => {
    const { turner, angles, rotated } = setup();
    turner.hold({ face: "R" }, 0.7);
    turner.release(0);
    expect(turner.state).toEqual(solved());
    expect(angles.get("R")).toBeCloseTo(0.7);
    turner.update(80);
    expect(rotated()).toEqual([]);
  });

  it("settles into the move when let go past an eighth of a turn", () => {
    const { turner, angles, screen, rotated } = setup();
    turner.hold({ face: "R" }, 0.9);
    turner.release(0);
    expect(turner.state).toEqual(after("R"));
    expect(screen.cube).toEqual(after("R"));
    expect(angles.get("R")).toBeCloseTo(0.9 - Math.PI / 2);
    turner.update(80);
    expect(rotated()).toEqual([]);
  });

  it("makes a prime or a double depending on how far it was dragged", () => {
    const prime = setup();
    prime.turner.hold({ face: "R" }, -1.2);
    prime.turner.release(0);
    expect(prime.turner.state).toEqual(after("R'"));

    const double = setup();
    double.turner.hold({ face: "R" }, -3);
    double.turner.release(0);
    expect(double.turner.state).toEqual(after("R2"));
  });

  it("turns a middle layer like any other", () => {
    const { turner, angles } = setup();
    turner.hold({ face: "L", middle: true }, 0.9);
    expect(angles.get("L middle")).toBe(0.9);
    turner.release(0);
    expect(turner.state).toEqual(after("M"));
  });

  it("drops a held layer when a key is pressed", () => {
    const { turner, angles, play } = setup();
    turner.hold({ face: "R" }, 1.2);
    play("U", 0);
    expect(angles.get("R")).toBe(0);
    turner.release(0);
    expect(turner.state).toEqual(after("U"));
  });

  it("solves by playing every move back the other way", () => {
    const { turner, screen, rotated, play } = setup();
    play("R U F'", 0);
    turner.hold({ face: "L", middle: true }, 1.2);
    turner.release(10);
    turner.solve(20);
    expect(turner.state).toEqual(solved());
    // The first move back undoes the last one made: the middle turn.
    expect(rotated()).toEqual(["L middle"]);
    turner.update(10_000);
    expect(screen.cube).toEqual(solved());
  });

  it("skips turns that cancel out when solving", () => {
    const { turner, rotated, play } = setup();
    play("R U U' R' F", 0);
    turner.solve(0);
    expect(rotated()).toEqual(["F"]);
    turner.update(120);
    expect(rotated()).toEqual([]);
  });

  it("has nothing to solve after a reset or a solve", () => {
    const { turner, rotated, play } = setup();
    play("R U", 0);
    turner.reset();
    turner.solve(0);
    expect(rotated()).toEqual([]);

    play("F", 0);
    turner.solve(0);
    turner.update(10_000);
    turner.solve(10_000);
    expect(rotated()).toEqual([]);
    expect(turner.state).toEqual(solved());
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
