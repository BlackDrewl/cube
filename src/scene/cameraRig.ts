import * as THREE from "three";
import { easeOut } from "./ease";

const SWING_MS = 200;
const UP = new THREE.Vector3(0, 1, 0);
const SIDEWAYS = new THREE.Vector3(1, 0, 0);

export type CameraRig = {
  /**
   * Turns the camera round the cube, about its own axes, by radians: yaw round the screen's up
   * (positive moves the camera right, so the cube turns left), pitch round the screen's sideways
   * (positive moves it down, so the cube tips up). No up or down limit, so it can go right over the top.
   */
  tumble(yaw: number, pitch: number): void;
  /** The same as tumble, eased over a moment. Pressing again mid-swing adds to where it was going. */
  swing(yaw: number, pitch: number, now?: number): void;
  /** How the camera is turned, or will be once a swing ends. */
  heading(): THREE.Quaternion;
  distance(): number;
  /** Moves the camera nearer or further, within the allowed range. */
  zoomTo(distance: number): void;
  stop(): void;
  /** Call once per frame. */
  update(now: number): void;
};

const turnBy = (q: THREE.Quaternion, yaw: number, pitch: number) =>
  q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw)).multiply(new THREE.Quaternion().setFromAxisAngle(SIDEWAYS, pitch));

/** Keeps the camera looking at the cube's centre (the origin) from any angle. */
export function createCameraRig(
  camera: THREE.Camera,
  range: { min: number; max: number },
  isInstant: () => boolean = () => false,
): CameraRig {
  let distance = camera.position.length();
  camera.lookAt(0, 0, 0);
  let swinging: { from: THREE.Quaternion; to: THREE.Quaternion; startedAt: number } | null = null;

  function place(q: THREE.Quaternion) {
    camera.quaternion.copy(q).normalize();
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion);
    // Pointer code projects through the camera between frames, before the renderer would refresh this.
    camera.updateMatrixWorld();
  }

  const rig: CameraRig = {
    tumble(yaw, pitch) {
      swinging = null;
      place(turnBy(camera.quaternion, yaw, pitch));
    },
    swing(yaw, pitch, now = performance.now()) {
      const to = turnBy(rig.heading(), yaw, pitch);
      swinging = { from: camera.quaternion.clone(), to, startedAt: now };
      if (isInstant()) rig.update(now + SWING_MS);
    },
    heading() {
      return (swinging?.to ?? camera.quaternion).clone();
    },
    distance: () => distance,
    zoomTo(to) {
      distance = THREE.MathUtils.clamp(to, range.min, range.max);
      place(camera.quaternion);
    },
    stop() {
      swinging = null;
    },
    update(now) {
      if (!swinging) return;
      const { from, to, startedAt } = swinging;
      const t = THREE.MathUtils.clamp((now - startedAt) / SWING_MS, 0, 1);
      place(from.clone().slerp(to, easeOut(t)));
      if (t === 1) swinging = null;
    },
  };
  return rig;
}
