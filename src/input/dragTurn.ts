import { FACES, NORMAL, type Face } from "../cube/cube";
import { cross, dot, scale, type Vec3 } from "../cube/vec";

/** direction 1: dragging forwards turns the layer clockwise as you look at that side. */
export type DragTurn = { face: Face; direction: 1 | -1 };

/**
 * Which layer turns when the sticker on the block at `grid`, on the side facing `normal`,
 * is dragged along `along` (a unit axis lying on that side). Null for a middle slice, which isn't a face move.
 */
export function dragTurn(grid: Vec3, normal: Vec3, along: Vec3): DragTurn | null {
  const axis = cross(normal, along);
  const layer = dot(grid, axis);
  if (layer === 0) return null;

  const outward = scale(axis, Math.sign(layer));
  const face = FACES.find((f) => dot(NORMAL[f], outward) === 1);
  if (!face) throw new Error(`No face points along ${outward}`);
  // Dragging along `along` turns the layer anticlockwise round `axis`, which is clockwise seen from the far end.
  return { face, direction: layer > 0 ? -1 : 1 };
}
