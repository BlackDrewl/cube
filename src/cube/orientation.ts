import { FACES, NORMAL, type Face, type Move } from "./cube";
import { cross, dot, scale, type Vec3 } from "./vec";

/** Which side of the cube each notation letter means from where you're looking: frame.R is the side on your right. */
export type ViewFrame = Record<Face, Face>;

const faceWithNormal = (n: Vec3): Face => {
  const face = FACES.find((f) => dot(NORMAL[f], n) === 1);
  if (!face) throw new Error(`No face points along ${n}`);
  return face;
};

const closest = (direction: Vec3, among: readonly Face[]): Face =>
  among.reduce((best, f) => (dot(NORMAL[f], direction) > dot(NORMAL[best], direction) ? f : best));

/**
 * Works out the frame from two directions in the cube's space: towards the viewer, and the screen's up.
 * Front and top are snapped to the nearest sides; right is derived from them, so the frame is
 * always a real way of holding the cube, even when the camera sits exactly between two sides.
 */
export function viewFrame(towardsViewer: Vec3, screenUp: Vec3): ViewFrame {
  const front = closest(towardsViewer, FACES);
  const top = closest(
    screenUp,
    FACES.filter((f) => dot(NORMAL[f], NORMAL[front]) === 0),
  );
  const right = faceWithNormal(cross(NORMAL[top], NORMAL[front]));
  const opposite = (f: Face) => faceWithNormal(scale(NORMAL[f], -1));

  return { F: front, B: opposite(front), U: top, D: opposite(top), R: right, L: opposite(right) };
}

/** Turns moves read from the viewer's side into moves on the cube's actual sides. */
export function orientMoves(moves: readonly Move[], frame: ViewFrame): Move[] {
  return moves.map(({ face, turns }) => ({ face: frame[face], turns }));
}
