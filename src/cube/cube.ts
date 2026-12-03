import { add, cross, dot, scale, type Vec3 } from "./vec";

export const FACES = ["U", "R", "F", "D", "L", "B"] as const;
export type Face = (typeof FACES)[number];

/**
 * 54 stickers: 9 per face in FACES order, each face read left to right, top to bottom
 * as you look straight at it. A sticker's colour is named after the face it starts on.
 */
export type Cube = readonly Face[];

/** Clockwise quarter turns as you look at the face: 1 = R, 2 = R2, 3 = R'. */
export type Turns = 1 | 2 | 3;
/**
 * A layer is named after the side it turns like: that side's own layer, or with `middle`
 * the slice just inside it. Standard notation's M is L's middle, E is D's and S is F's.
 */
export type Layer = { face: Face; middle?: boolean };
export type Move = Layer & { turns: Turns };

/** position is the centre of the small block the sticker sits on (each axis -1, 0 or 1). */
export type Sticker = { face: Face; position: Vec3; normal: Vec3 };

// Same axes as Three.js: +x right, +y up, +z towards the viewer (the front).
export const NORMAL: Record<Face, Vec3> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};

// Which way "right" and "down" point on each face's 3×3 grid, looking straight at it.
const GRID: Record<Face, { right: Vec3; down: Vec3 }> = {
  U: { right: [1, 0, 0], down: [0, 0, 1] },
  R: { right: [0, 0, -1], down: [0, -1, 0] },
  F: { right: [1, 0, 0], down: [0, -1, 0] },
  D: { right: [1, 0, 0], down: [0, 0, -1] },
  L: { right: [0, 0, 1], down: [0, -1, 0] },
  B: { right: [-1, 0, 0], down: [0, -1, 0] },
};

// Clockwise seen from outside is -90° around the face's normal: v' = n(n·v) - n×v.
const turnClockwise = (v: Vec3, n: Vec3): Vec3 => add(scale(n, dot(n, v)), scale(cross(n, v), -1));

export const STICKERS: readonly Sticker[] = FACES.flatMap((face) => {
  const { right, down } = GRID[face];
  return Array.from({ length: 9 }, (_, i) => {
    const row = Math.floor(i / 3) - 1;
    const col = (i % 3) - 1;
    const position = add(NORMAL[face], add(scale(right, col), scale(down, row)));
    return { face, position, normal: NORMAL[face] };
  });
});

// String(-0) is "0", so the -0s that rotation produces still match.
const key = (position: Vec3, normal: Vec3) => `${position}|${normal}`;
const INDEX = new Map(STICKERS.map((s, i) => [key(s.position, s.normal), i]));

export const LAYERS: readonly Layer[] = FACES.flatMap((face) => [{ face }, { face, middle: true }]);

export const sameLayer = (a: Layer, b: Layer) => a.face === b.face && !a.middle === !b.middle;

/** How far a layer's blocks sit along its side's normal: 1 for the side itself, 0 for its middle. */
export const depthOf = (layer: Layer) => (layer.middle ? 0 : 1);

const layerKey = (layer: Layer) => `${layer.face}${layer.middle ? " middle" : ""}`;

// The result's [i] is where sticker i ends up after one clockwise turn of that layer.
function quarterTurn(layer: Layer): readonly number[] {
  const n = NORMAL[layer.face];
  return STICKERS.map((s, i) => {
    if (dot(s.position, n) !== depthOf(layer)) return i;
    const to = INDEX.get(key(turnClockwise(s.position, n), turnClockwise(s.normal, n)));
    if (to === undefined) throw new Error(`Turning ${layerKey(layer)} lost sticker ${i}`);
    return to;
  });
}

const QUARTER_TURN = new Map(LAYERS.map((layer) => [layerKey(layer), quarterTurn(layer)]));

export function solved(): Cube {
  return FACES.flatMap((face) => Array<Face>(9).fill(face));
}

export function applyMove(cube: Cube, move: Move): Cube {
  const quarter = QUARTER_TURN.get(layerKey(move));
  if (!quarter) throw new Error(`Unknown layer ${layerKey(move)}`);
  let state = cube;
  for (let t = 0; t < move.turns; t++) {
    const next = new Array<Face>(state.length);
    quarter.forEach((to, from) => {
      next[to] = state[from];
    });
    state = next;
  }
  return state;
}

export function applyMoves(cube: Cube, moves: readonly Move[]): Cube {
  return moves.reduce(applyMove, cube);
}

/** The sequence that undoes `moves`: reversed, each turned the other way. */
export function invertMoves(moves: readonly Move[]): Move[] {
  return moves.toReversed().map((move) => ({ ...move, turns: (4 - move.turns) as Turns }));
}

/** The same moves with back-to-back turns of one layer merged: R R becomes R2, and R R' disappears. */
export function simplifyMoves(moves: readonly Move[]): Move[] {
  const out: Move[] = [];
  for (const move of moves) {
    const last = out.at(-1);
    if (!last || !sameLayer(last, move)) {
      out.push(move);
      continue;
    }
    const turns = (last.turns + move.turns) % 4;
    out.pop();
    if (turns) out.push({ ...last, turns: turns as Turns });
  }
  return out;
}

// Middle turns move the centres, so any one colour per side counts, not just the side's starting colour.
export function isSolved(cube: Cube): boolean {
  return FACES.every((_, f) => cube.slice(f * 9, f * 9 + 9).every((colour) => colour === cube[f * 9]));
}
