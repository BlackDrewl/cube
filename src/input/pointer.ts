import * as THREE from "three";
import { cross, dot, scale, type Vec3 } from "../cube/vec";
import { CUBE_HALF_WIDTH } from "../scene/cubeView";
import type { Turner } from "../scene/turner";
import { dragTurn, spotAt, type DragTurn } from "./dragTurn";

// How far the pointer moves, in CSS pixels, before we decide which way the layer turns.
const LOCK_PX = 6;
// A small turn in radians, used to see which way the touched point moves on screen when a layer turns.
const NUDGE = 0.01;

type Locked = DragTurn & { screenDirection: THREE.Vector2; pxPerRadian: number };
type Drag = {
  pointerId: number;
  start: THREE.Vector2;
  last: THREE.Vector2;
  point: THREE.Vector3;
  grid: Vec3;
  normal: Vec3;
  turn?: Locked;
};

const distanceFromAxis = (point: THREE.Vector3, axis: Vec3) =>
  point.clone().projectOnPlane(new THREE.Vector3(...axis)).length();

const AXES: Vec3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/**
 * Dragging anywhere on the cube, black edges included, turns the layer under the pointer.
 * Dragging the background, and pinching, are left to the orbit controls.
 */
export function enableLayerDrag(canvas: HTMLCanvasElement, camera: THREE.Camera, turner: Turner, onGrab: () => void) {
  const raycaster = new THREE.Raycaster();
  // The whole cube as one box, so a touch on a gap or a rounded edge still counts as the cube.
  const outside = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3().setScalar(CUBE_HALF_WIDTH * 2));
  let drag: Drag | null = null;
  let handingOver = false;
  const down = new Set<number>();

  function pointOnCube(event: PointerEvent): THREE.Vector3 | null {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((event.clientX - left) / width) * 2 - 1, -((event.clientY - top) / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray.intersectBox(outside, new THREE.Vector3());
  }

  function toScreen(point: THREE.Vector3): THREE.Vector2 {
    const ndc = point.clone().project(camera);
    return new THREE.Vector2((ndc.x * canvas.clientWidth) / 2, (-ndc.y * canvas.clientHeight) / 2);
  }

  /**
   * The touched layer can turn round either axis lying on its side. For each, see which way the touched
   * point would move on screen, and pick the one that looks most like the way the pointer went.
   * Measuring along that path, rather than along the sticker grid, keeps the layer under the finger
   * even at corners and edges, where the grid and the path point different ways.
   */
  function lock({ point, grid, normal }: Drag, moved: THREE.Vector2): Locked {
    const here = toScreen(point);
    const candidates = AXES.filter((a) => dot(a, normal) === 0).map((axis) => {
      const turned = point.clone().applyAxisAngle(new THREE.Vector3(...axis), NUDGE);
      const onScreen = toScreen(turned).sub(here);
      return { axis, onScreen, fit: moved.dot(onScreen) / onScreen.length() };
    });
    const best = candidates.reduce((a, b) => (Math.abs(b.fit) > Math.abs(a.fit) ? b : a));
    const sign = Math.sign(best.fit);
    // Turning anticlockwise round `axis` moves the side's stickers along axis × normal.
    const along = cross(scale(best.axis, sign), normal);
    return {
      ...dragTurn(grid, normal, along),
      screenDirection: best.onScreen.clone().normalize().multiplyScalar(sign),
      // Points further from the axis travel further per turn; scaling every spot to a centre sticker's
      // distance means a corner needs no longer a drag than a centre.
      pxPerRadian: (best.onScreen.length() / NUDGE) * (CUBE_HALF_WIDTH / distanceFromAxis(point, best.axis)),
    };
  }

  /**
   * A second finger means a pinch. The orbit controls never saw the first finger go down, so it's
   * replayed to them before the second arrives, and they get both.
   */
  function handOverToPinch({ pointerId, last }: Drag) {
    drag = null;
    turner.finish();
    handingOver = true;
    canvas.dispatchEvent(
      new PointerEvent("pointerdown", { pointerId, pointerType: "touch", isPrimary: true, clientX: last.x, clientY: last.y, bubbles: true }),
    );
    handingOver = false;
  }

  // Capture phase on window runs before the orbit controls' own listener on the canvas, so a grab can be kept from them.
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (event.target !== canvas || handingOver) return;
      const anotherDown = down.size > 0;
      down.add(event.pointerId);
      if (drag) return handOverToPinch(drag);
      // A finger already orbiting means this one is joining it for a pinch.
      if (anotherDown || event.button !== 0) return;

      const point = pointOnCube(event);
      if (!point) return;

      event.stopPropagation();
      onGrab();
      // The cube might be mid-turn; the drag starts from where the turn ends.
      turner.finish();
      canvas.setPointerCapture(event.pointerId);
      const at = new THREE.Vector2(event.clientX, event.clientY);
      drag = { pointerId: event.pointerId, start: at, last: at.clone(), point, ...spotAt([point.x, point.y, point.z]) };
    },
    { capture: true },
  );

  for (const type of ["pointerup", "pointercancel"]) {
    window.addEventListener(type, (event) => void down.delete((event as PointerEvent).pointerId), { capture: true });
  }

  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.pointerId) return;
    drag.last.set(event.clientX, event.clientY);
    const moved = drag.last.clone().sub(drag.start);
    if (!drag.turn) {
      if (moved.length() < LOCK_PX) return;
      drag.turn = lock(drag, moved);
    }
    const { turn } = drag;
    turner.hold(turn.layer, (turn.direction * moved.dot(turn.screenDirection)) / turn.pxPerRadian);
  });

  const letGo = (event: PointerEvent) => {
    if (event.pointerId !== drag?.pointerId) return;
    if (drag.turn) turner.release();
    drag = null;
  };
  canvas.addEventListener("pointerup", letGo);
  canvas.addEventListener("pointercancel", letGo);
}
