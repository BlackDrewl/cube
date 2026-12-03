import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { parseMoves } from "./cube/notation";
import { orientMoves, viewFrame } from "./cube/orientation";
import { moveForKey, orbitForKey } from "./input/keys";
import { enableLayerDrag } from "./input/layerDrag";
import { createArrowOrbit } from "./scene/arrowOrbit";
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

scene.add(new THREE.AmbientLight("#ffffff", 1));
const sun = new THREE.DirectionalLight("#ffffff", 2);
sun.position.set(5, 8, 4);
scene.add(sun);
// Dimmer light from the opposite side, so the back faces aren't flat when you orbit round.
const fill = new THREE.DirectionalLight("#ffffff", 0.6);
fill.position.set(-4, -2, -5);
scene.add(fill);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 6;
controls.maxDistance = 14;

const view = createCubeView();
scene.add(view.object);

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const turner = createTurner(view, () => reducedMotion.matches);
const orbit = createArrowOrbit(camera, controls.target, () => reducedMotion.matches);
controls.addEventListener("start", () => orbit.stop());

// The cube itself never rotates, so world directions are the cube's own directions.
// Mid-swing, moves are read from where the camera is heading: that's the view you'll see them in.
function currentFrame() {
  const towards = (orbit.destination() ?? camera.position.clone().sub(controls.target)).normalize();
  // The orbit controls keep the camera upright, so screen up is world up with the viewing direction taken out.
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(towards, -towards.y).normalize();
  return viewFrame([towards.x, towards.y, towards.z], [up.x, up.y, up.z]);
}

// Holding the cube should hold the camera still too. OrbitControls has no public way to cancel the glide
// it eases out after a drag; _sphericalDelta is the rotation it has left to apply (three 0.187).
function stopCamera() {
  (controls as unknown as { _sphericalDelta: THREE.Spherical })._sphericalDelta.set(0, 0, 0);
  orbit.stop();
}

enableLayerDrag(canvas, camera, turner, stopCamera);

window.addEventListener("keydown", (event) => {
  const move = moveForKey(event);
  if (move) return turner.play(orientMoves([move], currentFrame()));
  const swing = orbitForKey(event);
  if (swing) orbit.nudge(...swing);
});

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
  orbit.update(now);
  // Damping eases the camera to a stop, so it needs updating every frame.
  controls.update();
  turner.update(now);
  renderer.render(scene, camera);
});
