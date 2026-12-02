import * as THREE from "three";
import { dot, scale, type Vec3 } from "../cube/vec";
import type { Turner } from "../scene/turner";
import { dragTurn, type DragTurn } from "./dragTurn";

// How far the pointer moves, in CSS pixels, before we decide which way the layer turns.
const LOCK_PX = 6;
// Roughly how far a sticker sits from its layer's axis, in scene units, so the layer keeps up with the pointer.
const RADIUS = 1.5;

type Locked = DragTurn & { screenDirection: THREE.Vector2; pxPerUnit: number };
type Drag = { pointerId: number; start: THREE.Vector2; point: THREE.Vector3; grid: Vec3; normal: Vec3; turn?: Locked | null };

const AXES: Vec3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

const snap = (v: THREE.Vector3): Vec3 => [Math.round(v.x), Math.round(v.y), Math.round(v.z)];

// The blocks' rounded edges have slanted normals; the side that was hit is the one the normal leans towards most.
function sideOf(normal: THREE.Vector3): Vec3 {
  const i = [0, 1, 2].reduce((best, j) => (Math.abs(normal.getComponent(j)) > Math.abs(normal.getComponent(best)) ? j : best));
  return scale(AXES[i], Math.sign(normal.getComponent(i)));
}

/** Dragging a sticker turns its layer. Dragging the background, or a centre sticker, is left to the orbit controls. */
export function enableLayerDrag(canvas: HTMLCanvasElement, camera: THREE.Camera, cube: THREE.Object3D, turner: Turner) {
  const raycaster = new THREE.Raycaster();
  let drag: Drag | null = null;

  function hitAt(event: PointerEvent) {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((event.clientX - left) / width) * 2 - 1, -((event.clientY - top) / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObject(cube, true)[0];
  }

  function toScreen(point: THREE.Vector3): THREE.Vector2 {
    const ndc = point.clone().project(camera);
    return new THREE.Vector2((ndc.x * canvas.clientWidth) / 2, (-ndc.y * canvas.clientHeight) / 2);
  }

  /** Picks the axis on the sticker's side that looks most like the way the pointer went. */
  function lock({ point, grid, normal }: Drag, moved: THREE.Vector2): Locked | null {
    const here = toScreen(point);
    const candidates = AXES.filter((a) => dot(a, normal) === 0).map((axis) => {
      const onScreen = toScreen(point.clone().add(new THREE.Vector3(...axis))).sub(here);
      return { axis, onScreen, fit: moved.dot(onScreen) / onScreen.length() };
    });
    const best = candidates.reduce((a, b) => (Math.abs(b.fit) > Math.abs(a.fit) ? b : a));
    const sign = Math.sign(best.fit);
    const along = scale(best.axis, sign);
    const turn = dragTurn(grid, normal, along);
    if (!turn) return null;
    return { ...turn, screenDirection: best.onScreen.clone().normalize().multiplyScalar(sign), pxPerUnit: best.onScreen.length() };
  }

  // Capture phase on window runs before the orbit controls' own listener on the canvas, so a grab can be kept from them.
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (event.target !== canvas) return;
      if (drag) return event.stopPropagation();
      if (event.button !== 0 || !hitAt(event)) return;

      // The layer under the pointer might be mid-turn; settle everything so blocks are back on the grid.
      turner.finish();
      cube.updateMatrixWorld(true);
      const hit = hitAt(event);
      if (!hit?.face) return;

      const grid = snap(hit.point);
      const normal = sideOf(hit.face.normal.clone().transformDirection(hit.object.matrixWorld));
      const outside = dot(grid, normal) === 1;
      // Centres only turn middle slices, which aren't face moves, so their drags orbit the view instead.
      if (!outside || grid.filter((n) => n !== 0).length === 1) return;

      event.stopPropagation();
      canvas.setPointerCapture(event.pointerId);
      drag = {
        pointerId: event.pointerId,
        start: new THREE.Vector2(event.clientX, event.clientY),
        point: hit.point,
        grid,
        normal,
      };
    },
    { capture: true },
  );

  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.pointerId) return;
    const moved = new THREE.Vector2(event.clientX, event.clientY).sub(drag.start);
    if (drag.turn === undefined) {
      if (moved.length() < LOCK_PX) return;
      drag.turn = lock(drag, moved);
    }
    const { turn } = drag;
    if (turn) turner.hold(turn.face, (turn.direction * moved.dot(turn.screenDirection)) / turn.pxPerUnit / RADIUS);
  });

  const letGo = (event: PointerEvent) => {
    if (event.pointerId !== drag?.pointerId) return;
    if (drag.turn) turner.release();
    drag = null;
  };
  canvas.addEventListener("pointerup", letGo);
  canvas.addEventListener("pointercancel", letGo);
}
