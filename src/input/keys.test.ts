import { describe, expect, it } from "vitest";
import { moveForKey, orbitForKey } from "./keys";

const press = (key: string, extra: Partial<KeyboardEvent> = {}) => ({
  key,
  shiftKey: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  repeat: false,
  ...extra,
});

describe("moveForKey", () => {
  it("turns the face named by the letter", () => {
    for (const face of ["U", "R", "F", "D", "L", "B"]) {
      expect(moveForKey(press(face.toLowerCase()))).toEqual({ face, turns: 1 });
    }
  });

  it("turns the middle slices with M, E and S", () => {
    expect(moveForKey(press("m"))).toEqual({ face: "L", middle: true, turns: 1 });
    expect(moveForKey(press("E", { shiftKey: true }))).toEqual({ face: "D", middle: true, turns: 3 });
    expect(moveForKey(press("s"))).toEqual({ face: "F", middle: true, turns: 1 });
  });

  it("makes a prime with Shift", () => {
    expect(moveForKey(press("R", { shiftKey: true }))).toEqual({ face: "R", turns: 3 });
  });

  it("ignores Caps Lock", () => {
    expect(moveForKey(press("R"))).toEqual({ face: "R", turns: 1 });
  });

  it("leaves browser shortcuts and held keys alone", () => {
    expect(moveForKey(press("r", { ctrlKey: true }))).toBeNull();
    expect(moveForKey(press("r", { metaKey: true }))).toBeNull();
    expect(moveForKey(press("r", { altKey: true }))).toBeNull();
    expect(moveForKey(press("r", { repeat: true }))).toBeNull();
  });

  it("ignores other keys", () => {
    expect(moveForKey(press("x"))).toBeNull();
    expect(moveForKey(press("Enter"))).toBeNull();
  });
});

describe("orbitForKey", () => {
  it("swings a quarter turn round with left and right, and over with up and down", () => {
    expect(orbitForKey(press("ArrowLeft"))).toEqual([Math.PI / 2, 0]);
    expect(orbitForKey(press("ArrowRight"))).toEqual([-Math.PI / 2, 0]);
    expect(orbitForKey(press("ArrowUp"))).toEqual([0, Math.PI / 2]);
    expect(orbitForKey(press("ArrowDown"))).toEqual([0, -Math.PI / 2]);
  });

  it("leaves Alt+arrows (back and forward) and held keys alone", () => {
    expect(orbitForKey(press("ArrowLeft", { altKey: true }))).toBeNull();
    expect(orbitForKey(press("ArrowLeft", { repeat: true }))).toBeNull();
    expect(orbitForKey(press("r"))).toBeNull();
  });
});
