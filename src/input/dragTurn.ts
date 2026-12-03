import { FACES, NORMAL, type Layer } from "../cube/cube";
import { cross, dot, scale, type Vec3 } from "../cube/vec";

/** direction 1: dragging forwards turns the layer clockwise as you look at its side. */
export type DragTurn = { layer: Layer; direction: 1 | -1 };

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
