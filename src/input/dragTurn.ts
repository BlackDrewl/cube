import { FACES, NORMAL, type Layer } from "../cube/cube";
import { cross, dot, scale, type Vec3 } from "../cube/vec";

/** direction 1: dragging forwards turns the layer clockwise as you look at its side. */
export type DragTurn = { layer: Layer; direction: 1 | -1 };

/**
 * The sticker spot under a point on the cube's outside: the block it's on and the side it faces.
 * Points on the black edges and gaps count too, as the spot they're closest to.
 */
export function spotAt(point: Vec3): { grid: Vec3; normal: Vec3 } {
  // The side is the one the point sits furthest out towards.
  const axis = [0, 1, 2].reduce((best, i) => (Math.abs(point[i]) > Math.abs(point[best]) ? i : best));
  const side = Math.sign(point[axis]);
  // + 0 turns the -0 from rounding small negatives into 0.
  const block = (i: number) => (i === axis ? side : Math.max(-1, Math.min(1, Math.round(point[i]))) + 0);
  const facing = (i: number) => (i === axis ? side : 0);
  return { grid: [block(0), block(1), block(2)], normal: [facing(0), facing(1), facing(2)] };
}

/**
 * Which layer turns when the sticker on the block at `grid`, on the side facing `normal`,
 * is dragged along `along` (a unit axis lying on that side), and which way.
 */
export function dragTurn(grid: Vec3, normal: Vec3, along: Vec3): DragTurn {
  const axis = cross(normal, along);
  const depth = dot(grid, axis);
  // A middle layer has no side of its own, so it's named after the side `axis` points to.
  const outward = depth < 0 ? scale(axis, -1) : axis;
  const face = FACES.find((f) => dot(NORMAL[f], outward) === 1);
  if (!face) throw new Error(`No face points along ${outward}`);
  // Dragging along `along` turns the layer anticlockwise round `axis`, which is clockwise seen from the far end.
  return { layer: depth === 0 ? { face, middle: true } : { face }, direction: depth < 0 ? 1 : -1 };
}
