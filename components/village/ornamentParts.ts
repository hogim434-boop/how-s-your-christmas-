// 업그레이드 오너먼트를 만들 때 함께 쓰는 "기본 부품 도구" 모음입니다.
// (upgradedOrnaments.ts 와 baubleGeometry.ts 가 같이 씁니다. 원래 upgradedOrnaments.ts 안에 있던 것을 옮겼습니다)
//
// 💡 모든 부품(piece)은 아래 속성 5개를 똑같이 가집니다. 서로 합칠(merge) 때 속성이 같아야 하기 때문입니다.
//   - position / normal : 위치와 면의 방향
//   - color            : 꼭짓점 색 (재질의 vertexColors)
//   - uv               : "무늬 그림(아틀라스)의 어느 곳을 붙일지" 좌표. 무늬 없는 부품은 아틀라스의 흰 칸을 가리켜서 꼭짓점 색 그대로 나옵니다
//   - gloss            : 윤기 정도(0 = 윤기 없음). 재질 셰이더가 읽어서 가짜 반짝임을 더합니다 (진짜 조명이 아니라 계산으로 만든 하이라이트)
//   - tint             : "주민이 고른 색"을 얼마나 입힐지(0 = 안 입힘, 1 = 그 색 그대로). 색을 모양에 굽지 않고 그릴 때 입혀서,
//                        색이 달라도 모양은 하나만 만들어 같이 씁니다 (11.30, 메모리 절약). 색은 InstancedMesh 의 instanceColor 로 넘깁니다

import * as THREE from "three";
import { WHITE_UV } from "./ornamentAtlas";

export type ColorAt = (p: THREE.Vector3) => THREE.ColorRepresentation;

/** 위치·회전·크기를 한 번에 담은 변환 행렬 */
export function mat(
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] | number = 1,
): THREE.Matrix4 {
  const s =
    typeof scale === "number"
      ? new THREE.Vector3(scale, scale, scale)
      : new THREE.Vector3(...scale);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    s,
  );
}

/** 0~1 사이로 되풀이되는 값 (무늬를 반복시킬 때 씁니다) */
export const frac = (x: number) => x - Math.floor(x);

/** piece 에 줄 수 있는 추가 옵션 */
export type PieceOptions = {
  /** 윤기 정도 (0~1). 안 주면 0 */
  gloss?: number;
  /**
   * 부품이 원래 가진 uv(0~1)를 아틀라스 좌표로 바꾸는 함수.
   * 안 주면 모든 꼭짓점이 아틀라스의 흰 칸을 가리킵니다 (= 꼭짓점 색 그대로)
   */
  uv?: (u: number, v: number) => [number, number];
  /**
   * 주민이 고른 색을 입힐 정도 (0~1). 면의 위치를 받아 정하는 함수도 됩니다(줄무늬처럼 한 부품 안에서 섞일 때).
   * 색을 입히는 부품은 color 를 흰색(또는 회색 명암)으로 주세요. 화면에는 "color × 고른 색"으로 나옵니다. 안 주면 0
   */
  tint?: number | ((p: THREE.Vector3) => number);
};

/**
 * 부품 하나를 "색이 칠해진 조각"으로 만듭니다.
 * @param color 한 가지 색이거나, 면의 위치를 받아 색을 정하는 함수(줄무늬·소용돌이 무늬용). 위치는 옮기기 전 기준입니다
 * @param matrix 조각을 놓을 위치·회전·크기
 * @param options 윤기·무늬 좌표
 */
export function piece(
  geometry: THREE.BufferGeometry,
  color: THREE.ColorRepresentation | ColorAt,
  matrix?: THREE.Matrix4,
  options: PieceOptions = {},
): THREE.BufferGeometry {
  // 면마다 색을 또렷하게 나누려고, 꼭짓점을 면끼리 공유하지 않는 모양으로 풉니다
  // (법선은 그대로 따라오므로, 공 같은 둥근 모양은 여전히 매끈하게 보입니다)
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = g.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const uvs = new Float32Array(pos.count * 2);
  const gloss = new Float32Array(pos.count).fill(options.gloss ?? 0);
  const tint = new Float32Array(pos.count).fill(typeof options.tint === "number" ? options.tint : 0);
  const srcUv = g.getAttribute("uv");
  const c = new THREE.Color();
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  const tintAt = typeof options.tint === "function" ? options.tint : null;
  for (let i = 0; i < pos.count; i += 3) {
    if (typeof color === "function" || tintAt) {
      // 삼각형의 가운데 점으로 색(과 색 입힘 정도)을 정합니다
      center.set(0, 0, 0);
      for (let k = 0; k < 3; k++) center.add(v.fromBufferAttribute(pos, i + k));
      center.multiplyScalar(1 / 3);
    }
    c.set(typeof color === "function" ? color(center) : color);
    if (tintAt) tint.fill(tintAt(center), i, i + 3);
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  for (let i = 0; i < pos.count; i++) {
    const [u, w] =
      options.uv && srcUv ? options.uv(srcUv.getX(i), srcUv.getY(i)) : WHITE_UV;
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = w;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  g.setAttribute("gloss", new THREE.BufferAttribute(gloss, 1));
  g.setAttribute("tint", new THREE.BufferAttribute(tint, 1));
  if (matrix) g.applyMatrix4(matrix);
  return g;
}
