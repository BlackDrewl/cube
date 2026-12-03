import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createCameraRig } from "./cameraRig";

const QUARTER = Math.PI / 2;

function setup(isInstant?: () => boolean) {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 0, 10);
  return { camera, rig: createCameraRig(camera, { min: 6, max: 14 }, isInstant) };
}

const at = (v: THREE.Vector3) => v.toArray().map((n) => Math.round(n * 1000) / 1000 + 0);
const screenUp = (camera: THREE.Camera) => new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);

describe("camera rig", () => {
  it("moves the camera right with a positive yaw", () => {
    const { camera, rig } = setup();
    rig.tumble(QUARTER, 0);
    expect(at(camera.position)).toEqual([10, 0, 0]);
  });

  it("goes right over the bottom and comes up the back, upside down", () => {
    const { camera, rig } = setup();
    rig.tumble(0, QUARTER);
    expect(at(camera.position)).toEqual([0, -10, 0]);
    rig.tumble(0, QUARTER);
    expect(at(camera.position)).toEqual([0, 0, -10]);
    expect(at(screenUp(camera))).toEqual([0, -1, 0]);
  });

  it("comes back to the start after a full turn", () => {
    const { camera, rig } = setup();
    for (let i = 0; i < 4; i++) rig.tumble(0, QUARTER);
    expect(at(camera.position)).toEqual([0, 0, 10]);
    expect(at(screenUp(camera))).toEqual([0, 1, 0]);
  });

  it("always looks at the centre", () => {
    const { camera, rig } = setup();
    rig.tumble(0.7, -1.9);
    const looking = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    expect(at(looking)).toEqual(at(camera.position.clone().normalize().negate()));
  });

  it("eases a swing and adds a second press to the first", () => {
    const { camera, rig } = setup();
    rig.swing(QUARTER, 0, 0);
    rig.update(100);
    expect(camera.position.x).toBeGreaterThan(0);
    expect(camera.position.x).toBeLessThan(10);

    rig.swing(QUARTER, 0, 100);
    rig.update(300);
    expect(at(camera.position)).toEqual([0, 0, -10]);
  });

  it("tells you where a swing is heading", () => {
    const { rig } = setup();
    rig.swing(QUARTER, 0, 0);
    expect(at(new THREE.Vector3(0, 0, 1).applyQuaternion(rig.heading()))).toEqual([1, 0, 0]);
  });

  it("jumps straight there when animation is off", () => {
    const { camera, rig } = setup(() => true);
    rig.swing(0, QUARTER, 0);
    expect(at(camera.position)).toEqual([0, -10, 0]);
  });

  it("keeps the zoom in range", () => {
    const { camera, rig } = setup();
    rig.zoomTo(2);
    expect(camera.position.length()).toBeCloseTo(6);
    rig.zoomTo(50);
    expect(camera.position.length()).toBeCloseTo(14);
  });
});
