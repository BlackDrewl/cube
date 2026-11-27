export const FACES = ["U", "R", "F", "D", "L", "B"] as const;
export type Face = (typeof FACES)[number];

/**
 * 54 stickers: 9 per face in FACES order, each face read left to right, top to bottom
 * as you look straight at it. A sticker's colour is named after the face it starts on.
 */
export type Cube = readonly Face[];

/** Clockwise quarter turns as you look at the face: 1 = R, 2 = R2, 3 = R'. */
export type Turns = 1 | 2 | 3;
export type Move = { face: Face; turns: Turns };

export type Vec3 = readonly [number, number, number];

/** position is the centre of the small block the sticker sits on (each axis -1, 0 or 1). */
export type Sticker = { face: Face; position: Vec3; normal: Vec3 };

// Same axes as Three.js: +x right, +y up, +z towards the viewer (the front).
const NORMAL: Record<Face, Vec3> = {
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

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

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

// The result's [i] is where sticker i ends up after one clockwise turn of that face.
function quarterTurn(face: Face): readonly number[] {
  const n = NORMAL[face];
  return STICKERS.map((s, i) => {
    if (dot(s.position, n) !== 1) return i;
    const to = INDEX.get(key(turnClockwise(s.position, n), turnClockwise(s.normal, n)));
    if (to === undefined) throw new Error(`Turning ${face} lost sticker ${i}`);
    return to;
  });
}

const QUARTER_TURN: Record<Face, readonly number[]> = {
  U: quarterTurn("U"),
  R: quarterTurn("R"),
  F: quarterTurn("F"),
  D: quarterTurn("D"),
  L: quarterTurn("L"),
  B: quarterTurn("B"),
};

export function solved(): Cube {
  return FACES.flatMap((face) => Array<Face>(9).fill(face));
}

export function applyMove(cube: Cube, { face, turns }: Move): Cube {
  let state = cube;
  for (let t = 0; t < turns; t++) {
    const next = new Array<Face>(state.length);
    QUARTER_TURN[face].forEach((to, from) => {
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
  return moves.toReversed().map(({ face, turns }) => ({ face, turns: (4 - turns) as Turns }));
}

// Face turns never move the centres, so one colour per face means solved.
export function isSolved(cube: Cube): boolean {
  return FACES.every((_, f) => cube.slice(f * 9, f * 9 + 9).every((colour) => colour === cube[f * 9]));
}
