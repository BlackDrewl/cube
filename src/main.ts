import * as THREE from "three";
import { parseMoves } from "./cube/notation";
import { orientMoves, viewFrame } from "./cube/orientation";
import type { Move } from "./cube/cube";
import { moveForKey, orbitForKey } from "./input/keys";
import { enablePad, rememberPadSwitch } from "./input/pad";
import { enablePointerInput } from "./input/pointer";
import { createCameraRig } from "./scene/cameraRig";
import { createCubeView } from "./scene/cubeView";
import { createTurner } from "./scene/turner";
import "./style.css";

const canvas = document.querySelector<HTMLCanvasElement>("#scene");
if (!canvas) throw new Error("Missing #scene canvas");

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
// Past 2x, extra pixels cost GPU time without looking any sharper.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color("#111318");

// fov in degrees; near/far planes in scene units (the cube is 3 units wide).
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(5, 4, 7);

scene.add(new THREE.AmbientLight("#ffffff", 1.2));
// The light rides along with the camera, so whichever sides you turn towards you are lit the same.
// It sits up and to the right of your view (camera units), so the three sides you see shade differently.
const headlight = new THREE.DirectionalLight("#ffffff", 2);
headlight.position.set(3, 4, 0);
camera.add(headlight);
scene.add(camera);

const view = createCubeView();
scene.add(view.object);

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const turner = createTurner(view, () => reducedMotion.matches);
// Distances in scene units from the cube's centre.
const rig = createCameraRig(camera, { min: 6, max: 14 }, () => reducedMotion.matches);

// The cube itself never rotates, so world directions are the cube's own directions.
// Mid-swing, moves are read from where the camera is heading: that's the view you'll see them in.
function currentFrame() {
  const heading = rig.heading();
  const towards = new THREE.Vector3(0, 0, 1).applyQuaternion(heading);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(heading);
  return viewFrame([towards.x, towards.y, towards.z], [up.x, up.y, up.z]);
}

enablePointerInput(canvas, camera, turner, rig);

const turn = (move: Move) => turner.play(orientMoves([move], currentFrame()));

window.addEventListener("keydown", (event) => {
  const move = moveForKey(event);
  if (move) return turn(move);
  const swing = orbitForKey(event);
  if (swing) rig.swing(...swing);
});

const pad = document.querySelector<HTMLElement>(".pad");
if (pad) enablePad(pad, turn, (yaw, pitch) => rig.swing(yaw, pitch));
const padSwitch = document.querySelector<HTMLInputElement>("#pad-switch");
if (padSwitch) rememberPadSwitch(padSwitch);

document.querySelector(".solve-button")?.addEventListener("click", () => turner.solve());

declare global {
  interface Window {
    cube?: { apply(alg: string): void; reset(): void };
  }
}

// Console playground while developing: cube.apply("R U R' U'"), cube.reset().
// Moves are read from where you're looking, so R is always the side on your right.
if (import.meta.env.DEV) {
  window.cube = {
    apply(alg) {
      turner.play(orientMoves(parseMoves(alg), currentFrame()));
    },
    reset() {
      turner.reset();
    },
  };
}

// Size the drawing buffer to the canvas's CSS size; ResizeObserver also fires once on start.
new ResizeObserver(() => {
  const { clientWidth: width, clientHeight: height } = canvas;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}).observe(canvas);

renderer.setAnimationLoop((now) => {
  rig.update(now);
  turner.update(now);
  renderer.render(scene, camera);
});
