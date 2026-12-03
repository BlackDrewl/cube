import * as THREE from "three";
import { cross, dot, scale, type Vec3 } from "../cube/vec";
import type { CameraRig } from "../scene/cameraRig";
import { CUBE_HALF_WIDTH } from "../scene/cubeView";
import type { Turner } from "../scene/turner";
import { dragTurn, spotAt, type DragTurn } from "./dragTurn";

// How far the pointer moves, in CSS pixels, before we decide which way the layer turns.
const LOCK_PX = 6;
// A small turn in radians, used to see which way the touched point moves on screen when a layer turns.
const NUDGE = 0.01;
// Turn speed: dragging this far (in cube units, as the cube looks on screen) turns a layer one radian.
// Smaller is quicker; 0.8 is about 100px for a quarter turn at the starting zoom.
const DRAG_RADIUS = 0.8;
// Dragging the background across the full height of the canvas turns the cube all the way round.
const TUMBLE_PER_HEIGHT = 2 * Math.PI;
// Mouse wheel zoom: each pixel of scroll changes the distance by this fraction.
const WHEEL_ZOOM = 0.001;

type Locked = DragTurn & { screenDirection: THREE.Vector2; pxPerRadian: number };
type Turning = { kind: "turn"; pointerId: number; start: THREE.Vector2; point: THREE.Vector3; grid: Vec3; normal: Vec3; turn?: Locked };
type Gesture =
  | Turning
  | { kind: "tumble"; pointerId: number }
  | { kind: "pinch"; startGap: number; startDistance: number };

const AXES: Vec3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/**
 * All pointer input on the canvas. One finger or the mouse on the cube, black edges included, turns
 * the layer under it; on the background it tumbles the whole cube. Two fingers pinch to zoom, and the
 * mouse wheel zooms too.
 */
export function enablePointerInput(canvas: HTMLCanvasElement, camera: THREE.Camera, turner: Turner, rig: CameraRig) {
  const raycaster = new THREE.Raycaster();
  // The whole cube as one box, so a touch on a gap or a rounded edge still counts as the cube.
  const outside = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3().setScalar(CUBE_HALF_WIDTH * 2));
  const pointers = new Map<number, THREE.Vector2>();
  let gesture: Gesture | null = null;

  function pointOnCube(at: THREE.Vector2): THREE.Vector3 | null {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((at.x - left) / width) * 2 - 1, -((at.y - top) / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray.intersectBox(outside, new THREE.Vector3());
  }

  function toScreen(point: THREE.Vector3): THREE.Vector2 {
    const ndc = point.clone().project(camera);
    return new THREE.Vector2((ndc.x * canvas.clientWidth) / 2, (-ndc.y * canvas.clientHeight) / 2);
  }

  /** How many pixels one scene unit spans at the cube's centre, which follows the zoom. */
  function pxPerUnit(): number {
    const sideways = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    return toScreen(sideways).sub(toScreen(new THREE.Vector3())).length();
  }

  /**
   * The touched layer can turn round either axis lying on its side. For each, see which way the touched
   * point would move on screen, and pick the one that looks most like the way the pointer went.
   * Measuring along that path, rather than along the sticker grid, keeps the layer under the finger
   * even at corners and edges, where the grid and the path point different ways.
   */
  function lock({ point, grid, normal }: Turning, moved: THREE.Vector2): Locked {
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
      // Measured against the cube's size on screen, not the touched spot: perspective makes a corner's path
      // look shorter than a centre's, which made the same swipe turn corners further than middles.
      pxPerRadian: DRAG_RADIUS * pxPerUnit(),
    };
  }

  function fingerGap(): number {
    const [a, b] = [...pointers.values()];
    return a && b ? a.distanceTo(b) : 0;
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const at = new THREE.Vector2(event.clientX, event.clientY);
    pointers.set(event.pointerId, at);
    canvas.setPointerCapture(event.pointerId);
    // Touching anything holds the camera still, even mid arrow-key swing.
    rig.stop();

    if (pointers.size === 2) {
      // A second finger means a pinch; a layer half turned by the first finger goes back.
      if (gesture?.kind === "turn") turner.finish();
      gesture = { kind: "pinch", startGap: fingerGap(), startDistance: rig.distance() };
      return;
    }
    if (pointers.size > 2) return;

    const point = pointOnCube(at);
    if (!point) {
      gesture = { kind: "tumble", pointerId: event.pointerId };
      return;
    }
    // The cube might be mid-turn; the drag starts from where the turn ends.
    turner.finish();
    // A copy: `at` is also the finger's live position, which moves.
    gesture = { kind: "turn", pointerId: event.pointerId, start: at.clone(), point, ...spotAt([point.x, point.y, point.z]) };
  });

  canvas.addEventListener("pointermove", (event) => {
    const last = pointers.get(event.pointerId);
    if (!last || !gesture) return;
    const delta = new THREE.Vector2(event.clientX, event.clientY).sub(last);
    last.set(event.clientX, event.clientY);

    if (gesture.kind === "pinch") {
      // Fingers apart zooms in: the camera distance shrinks as the gap grows.
      if (pointers.size === 2) rig.zoomTo((gesture.startDistance * gesture.startGap) / Math.max(fingerGap(), 1));
      return;
    }
    if (event.pointerId !== gesture.pointerId) return;

    if (gesture.kind === "tumble") {
      // Negative: dragging right should turn the cube right, which moves the camera left.
      const perPx = TUMBLE_PER_HEIGHT / canvas.clientHeight;
      rig.tumble(-delta.x * perPx, -delta.y * perPx);
      return;
    }

    const moved = last.clone().sub(gesture.start);
    if (!gesture.turn) {
      if (moved.length() < LOCK_PX) return;
      gesture.turn = lock(gesture, moved);
    }
    const { turn } = gesture;
    turner.hold(turn.layer, (turn.direction * moved.dot(turn.screenDirection)) / turn.pxPerRadian);
  });

  const letGo = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return;
    if (gesture?.kind === "turn" && gesture.pointerId === event.pointerId && gesture.turn) turner.release();
    // After a pinch, the finger left behind does nothing until it's lifted, so the cube doesn't jump.
    if (pointers.size === 0 || gesture?.kind !== "pinch") gesture = null;
  };
  canvas.addEventListener("pointerup", letGo);
  canvas.addEventListener("pointercancel", letGo);

  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      rig.zoomTo(rig.distance() * Math.exp(event.deltaY * WHEEL_ZOOM));
    },
    { passive: false },
  );
}
