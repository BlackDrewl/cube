import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createArrowOrbit } from "./arrowOrbit";

function setup(isInstant?: () => boolean) {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 0, 10);
  const target = new THREE.Vector3();
  return { camera, orbit: createArrowOrbit(camera, target, isInstant) };
}

const expectAt = (camera: THREE.Camera, x: number, y: number, z: number) =>
  expect(camera.position.toArray().map((n) => Math.round(n * 1000) / 1000 + 0)).toEqual([x, y, z]);

describe("arrow orbit", () => {
  it("swings a quarter of the way round and stops", () => {
    const { camera, orbit } = setup();
    orbit.nudge(Math.PI / 2, 0, 0);
    orbit.update(100);
    expect(camera.position.x).toBeGreaterThan(0);
    expect(camera.position.length()).toBeCloseTo(10);

    orbit.update(200);
    expectAt(camera, 10, 0, 0);
    expect(orbit.destination()).toBeNull();
  });

  it("adds a second press to where the first was going", () => {
    const { camera, orbit } = setup();
    orbit.nudge(Math.PI / 2, 0, 0);
    orbit.update(50);
    orbit.nudge(Math.PI / 2, 0, 50);
    orbit.update(250);
    expectAt(camera, 0, 0, -10);
  });

  it("keeps going the right way when a second press lands as the angle wraps past half a turn", () => {
    const { camera, orbit } = setup();
    camera.position.set(1, 0, -10);
    orbit.nudge(Math.PI / 2, 0, 0);
    orbit.update(100);
    orbit.nudge(Math.PI / 2, 0, 100);
    orbit.update(150);
    expect(camera.position.x).toBeLessThan(0);
    orbit.update(300);
    expectAt(camera, -1, 0, 10);
  });

  it("stops short of the top and bottom", () => {
    const { camera, orbit } = setup();
    orbit.nudge(0, -10, 0);
    orbit.update(200);
    expect(camera.position.y).toBeLessThan(10);
    expect(Math.hypot(camera.position.x, camera.position.z)).toBeGreaterThan(1);
  });

  it("tells you where it's heading while it moves", () => {
    const { orbit } = setup();
    orbit.nudge(Math.PI / 2, 0, 0);
    expect(orbit.destination()?.x).toBeCloseTo(10);
  });

  it("jumps straight there when animation is off", () => {
    const { camera, orbit } = setup(() => true);
    orbit.nudge(Math.PI / 2, 0, 0);
    expectAt(camera, 10, 0, 0);
  });
});
