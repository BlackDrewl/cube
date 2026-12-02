import * as THREE from "three";
import { easeOut } from "./ease";

const SWING_MS = 200;
// Keeps the camera off the poles, where "up" on screen stops being defined. Radians.
const POLE_MARGIN = 0.15;

export type ArrowOrbit = {
  /** Swings the camera round the target: theta round the vertical, phi towards the bottom (radians). */
  nudge(theta: number, phi: number, now?: number): void;
  /** Where the camera is heading, relative to the target, or null when it isn't moving. */
  destination(): THREE.Vector3 | null;
  stop(): void;
  /** Call once per frame, before the orbit controls. */
  update(now: number): void;
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
// The shortest signed angle from b to a, so a swing never goes the long way round.
const angleBetween = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function createArrowOrbit(
  camera: THREE.Camera,
  target: THREE.Vector3,
  isInstant: () => boolean = () => false,
): ArrowOrbit {
  let swing: { from: THREE.Spherical; to: THREE.Spherical; startedAt: number } | null = null;

  const place = (s: THREE.Spherical) => camera.position.setFromSpherical(s).add(target);

  return {
    nudge(theta, phi, now = performance.now()) {
      const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
      // Pressing again mid-swing adds to where it was going, so quick presses don't lose steps.
      const to = from.clone();
      if (swing) {
        to.theta += angleBetween(swing.to.theta, from.theta);
        to.phi = swing.to.phi;
      }
      to.theta += theta;
      to.phi = THREE.MathUtils.clamp(to.phi + phi, POLE_MARGIN, Math.PI - POLE_MARGIN);

      swing = { from, to, startedAt: now };
      if (isInstant()) this.update(now + SWING_MS);
    },
    destination() {
      return swing ? new THREE.Vector3().setFromSpherical(swing.to) : null;
    },
    stop() {
      swing = null;
    },
    update(now) {
      if (!swing) return;
      const { from, to, startedAt } = swing;
      const t = THREE.MathUtils.clamp((now - startedAt) / SWING_MS, 0, 1);
      const k = easeOut(t);
      place(new THREE.Spherical(lerp(from.radius, to.radius, k), lerp(from.phi, to.phi, k), lerp(from.theta, to.theta, k)));
      if (t === 1) swing = null;
    },
  };
}
