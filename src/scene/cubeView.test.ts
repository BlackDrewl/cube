import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FACES, applyMove, applyMoves, solved, type Cube, type Face } from "../cube/cube";
import { parseMoves } from "../cube/notation";
import { createCubeView } from "./cubeView";

const scrambled = applyMoves(solved(), parseMoves("R U2 F' L D2 B R' U F2 L'"));

// Where every sticker is in the scene, and its colour.
function picture(cube: Cube, face: Face, angle: number): string[] {
  const { object, show, turnLayer } = createCubeView();
  show(cube);
  turnLayer(face, angle);
  object.updateMatrixWorld(true);

  const stickers: string[] = [];
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !(child.geometry instanceof THREE.ShapeGeometry)) return;
    // + 0 turns -0 into 0.
    const place = child.getWorldPosition(new THREE.Vector3()).toArray().map((n) => Math.round(n * 100) + 0);
    stickers.push(`${place} ${child.material.color.getHexString()}`);
  });
  return stickers.sort();
}

describe.each(FACES)("rotating the %s layer on screen", (face) => {
  it("by a quarter turn looks the same as making that move", () => {
    const turned = picture(scrambled, face, Math.PI / 2);
    expect(turned).toHaveLength(54);
    expect(turned).toEqual(picture(applyMove(scrambled, { face, turns: 1 }), face, 0));
  });

  it("anticlockwise looks the same as making the prime", () => {
    expect(picture(scrambled, face, -Math.PI / 2)).toEqual(picture(applyMove(scrambled, { face, turns: 3 }), face, 0));
  });
});
