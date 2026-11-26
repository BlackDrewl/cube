import * as THREE from "three";
import "./style.css";

const canvas = document.querySelector<HTMLCanvasElement>("#scene");
if (!canvas) throw new Error("Missing #scene canvas");

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
// Past 2x, extra pixels cost GPU time without looking any sharper.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color("#111318");

// fov in degrees; near/far planes in scene units (the cube will be ~3 units wide).
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(4, 3, 6);
camera.lookAt(0, 0, 0);

scene.add(new THREE.AmbientLight("#ffffff", 0.6));
const sun = new THREE.DirectionalLight("#ffffff", 2);
sun.position.set(5, 8, 4);
scene.add(sun);

// Placeholder until the real cube in step 3.
const box = new THREE.Mesh(
  new THREE.BoxGeometry(2, 2, 2),
  new THREE.MeshStandardMaterial({ color: "#e8e8e8" }),
);
scene.add(box);

// Size the drawing buffer to the canvas's CSS size; ResizeObserver also fires once on start.
new ResizeObserver(() => {
  const { clientWidth: width, clientHeight: height } = canvas;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}).observe(canvas);

renderer.setAnimationLoop((time) => {
  box.rotation.y = time / 2000;
  renderer.render(scene, camera);
});
