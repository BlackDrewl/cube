import { FACES, type Face, type Move } from "../cube/cube";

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

const isFace = (key: string): key is Face => (FACES as readonly string[]).includes(key);

// Ctrl+R, Alt+Left and the like belong to the browser. Held keys repeat ~30 times a second, which would spin the cube.
const ignored = (e: KeyPress) => e.ctrlKey || e.metaKey || e.altKey || e.repeat;

/** The move a key asks for, read from the viewer's side. Shift makes it a prime. */
export function moveForKey(e: KeyPress): Move | null {
  if (ignored(e)) return null;
  const face = e.key.toUpperCase();
  return isFace(face) ? { face, turns: e.shiftKey ? 3 : 1 } : null;
}

export function orbitForKey(e: KeyPress): readonly [number, number] | null {
  if (ignored(e)) return null;
  return ORBIT[e.key] ?? null;
}
