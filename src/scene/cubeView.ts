import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { NORMAL, STICKERS, depthOf, type Cube, type Face, type Layer } from "../cube/cube";

// Sizes in scene units; blocks sit 1 unit apart, so 0.96 leaves a thin dark gap between them.
const BLOCK_SIZE = 0.96;
const STICKER_SIZE = 0.8;
// Lifts stickers just off the block so the two surfaces don't flicker against each other.
const STICKER_LIFT = 0.002;
/** Half the width of the whole cube, from its centre to the outside of the stickers. */
export const CUBE_HALF_WIDTH = 1 + BLOCK_SIZE / 2 + STICKER_LIFT;

const material = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.35 });

const STICKER_MATERIAL: Record<Face, THREE.MeshStandardMaterial> = {
  U: material("#f4f4ef"),
  R: material("#c41e3a"),
  F: material("#009e60"),
  D: material("#ffd500"),
  L: material("#ff5800"),
  B: material("#0051ba"),
};

export type CubeView = {
  object: THREE.Group;
  /** Repaints every sticker from the cube state. */
  show(cube: Cube): void;
  /**
   * Rotates one layer, in radians, clockwise as you look at the side it's named after.
   * 0 puts it back. Put one layer back before rotating another: they share blocks.
   */
  turnLayer(layer: Layer, angle: number): void;
};

export function createCubeView(): CubeView {
  const object = new THREE.Group();

  // One geometry and material shared by all 26 blocks, and one geometry by all 54 stickers.
  const blockGeometry = new RoundedBoxGeometry(BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE, 3, 0.08);
  const blockMaterial = new THREE.MeshStandardMaterial({ color: "#16181d", roughness: 0.6 });
  const stickerGeometry = roundedSquare(STICKER_SIZE, 0.1);

  // The hidden centre block (0, 0, 0) is skipped.
  const blocks = new Map<string, THREE.Mesh>();
  const homes = new Map<THREE.Mesh, THREE.Vector3>();
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      for (const z of [-1, 0, 1]) {
        if (x === 0 && y === 0 && z === 0) continue;
        const block = new THREE.Mesh(blockGeometry, blockMaterial);
        block.position.set(x, y, z);
        blocks.set(`${[x, y, z]}`, block);
        homes.set(block, block.position.clone());
        object.add(block);
      }
    }
  }

  const facingOut = new THREE.Vector3(0, 0, 1);
  const stickers = STICKERS.map(({ position, normal }) => {
    const block = blocks.get(`${position}`);
    if (!block) throw new Error(`No block at ${position}`);

    const sticker = new THREE.Mesh(stickerGeometry, STICKER_MATERIAL.U);
    const outward = new THREE.Vector3(...normal);
    // A flat shape faces +z; turn it to face the same way as its side of the cube.
    sticker.quaternion.setFromUnitVectors(facingOut, outward);
    sticker.position.copy(outward).multiplyScalar(BLOCK_SIZE / 2 + STICKER_LIFT);
    // Child of its block, so it moves with the block when a face turns (step 4).
    block.add(sticker);
    return sticker;
  });

  return {
    object,
    show(cube) {
      stickers.forEach((sticker, i) => {
        sticker.material = STICKER_MATERIAL[cube[i]];
      });
    },
    turnLayer(layer, angle) {
      const axis = new THREE.Vector3(...NORMAL[layer.face]);
      for (const [block, home] of homes) {
        if (home.dot(axis) !== depthOf(layer)) continue;
        // Positive angles are anticlockwise in Three.js, hence the minus.
        block.position.copy(home).applyAxisAngle(axis, -angle);
        block.quaternion.setFromAxisAngle(axis, -angle);
      }
    },
  };
}

function roundedSquare(size: number, radius: number): THREE.ShapeGeometry {
  const h = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-h + radius, -h);
  shape.lineTo(h - radius, -h);
  shape.quadraticCurveTo(h, -h, h, -h + radius);
  shape.lineTo(h, h - radius);
  shape.quadraticCurveTo(h, h, h - radius, h);
  shape.lineTo(-h + radius, h);
  shape.quadraticCurveTo(-h, h, -h, h - radius);
  shape.lineTo(-h, -h + radius);
  shape.quadraticCurveTo(-h, -h, -h + radius, -h);
  return new THREE.ShapeGeometry(shape, 4);
}
