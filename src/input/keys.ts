import type { Move } from "../cube/cube";
import { parseMoves } from "../cube/notation";

type KeyPress = Pick<KeyboardEvent, "key" | "shiftKey" | "ctrlKey" | "metaKey" | "altKey" | "repeat">;

const QUARTER = Math.PI / 2;
const EIGHTH = Math.PI / 4;

/** [around the vertical, towards the bottom] in radians. The cube turns the way the arrow points, as when dragging it. */
const ORBIT: Record<string, readonly [number, number]> = {
  ArrowLeft: [QUARTER, 0],
  ArrowRight: [-QUARTER, 0],
  ArrowUp: [0, EIGHTH],
  ArrowDown: [0, -EIGHTH],
};

const TURN_KEY = /^[URFDLBMES]$/;

// Ctrl+R, Alt+Left and the like belong to the browser. Held keys repeat ~30 times a second, which would spin the cube.
const ignored = (e: KeyPress) => e.ctrlKey || e.metaKey || e.altKey || e.repeat;

/** The move a key asks for, read from the viewer's side: the letter in standard notation, with Shift for a prime. */
export function moveForKey(e: KeyPress): Move | null {
  if (ignored(e)) return null;
  const letter = e.key.toUpperCase();
  if (!TURN_KEY.test(letter)) return null;
  return parseMoves(e.shiftKey ? `${letter}'` : letter)[0] ?? null;
}

export function orbitForKey(e: KeyPress): readonly [number, number] | null {
  if (ignored(e)) return null;
  return ORBIT[e.key] ?? null;
}
