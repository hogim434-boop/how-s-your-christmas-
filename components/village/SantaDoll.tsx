"use client";

// 썰매에 앉은 산타 인형입니다. (11.29 사용자 요청: 루돌프가 끄는 썰매 위에 산타가 앉아 있게)
// 산타 모델 파일이 따로 없어서 공·원뿔·원통 같은 기본 도형을 조합해 만듭니다.
//
// 가볍게 만드는 방법
//   도형 20여 개를 따로 그리면 그리기 명령도 20여 번이 됩니다.
//   그래서 모든 도형을 "한 덩어리"로 합치고, 색은 점마다 칠해 두어(vertex color) 한 번에 그립니다.

import { useMemo } from "react";
import type { ThreeElements } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const COLORS = {
  red: "#c9302c",
  white: "#fbf6ec",
  skin: "#f3c9a8",
  black: "#26262b",
  gold: "#f0c24a",
  nose: "#e8998a",
};

type Part = {
  geometry: THREE.BufferGeometry;
  color: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
};

/** 도형 하나를 제자리로 옮기고, 모든 점에 색을 칠해서 돌려줍니다 */
function place({ geometry, color, position, rotation = [0, 0, 0], scale = [1, 1, 1] }: Part): THREE.BufferGeometry {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    new THREE.Vector3(...scale),
  );
  // 합치려면 모든 도형의 자료 구성이 같아야 해서, 색인(index)을 풀고 uv는 뺍니다
  const g = geometry.toNonIndexed();
  g.deleteAttribute("uv");
  g.applyMatrix4(matrix);
  const c = new THREE.Color(color);
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.dispose();
  return g;
}

/** 앉아 있는 산타의 모든 도형. 엉덩이가 y = 0, 앞(다리 뻗는 쪽)이 +z 입니다 */
function buildSanta(): THREE.BufferGeometry {
  const sphere = (r: number) => new THREE.SphereGeometry(r, 16, 12);
  const capsule = (r: number, length: number) => new THREE.CapsuleGeometry(r, length, 4, 10);
  const parts: Part[] = [
    // 몸통: 통통한 빨간 옷
    { geometry: sphere(0.36), color: COLORS.red, position: [0, 0.36, 0], scale: [1, 1.08, 0.95] },
    // 옷 아랫단의 흰 털
    { geometry: new THREE.TorusGeometry(0.3, 0.075, 8, 20), color: COLORS.white, position: [0, 0.1, 0], rotation: [Math.PI / 2, 0, 0] },
    // 검은 벨트와 금색 버클
    { geometry: new THREE.CylinderGeometry(0.365, 0.365, 0.09, 20, 1, true), color: COLORS.black, position: [0, 0.33, 0], scale: [1, 1, 0.95] },
    { geometry: new THREE.BoxGeometry(0.13, 0.12, 0.04), color: COLORS.gold, position: [0, 0.33, 0.345] },
    // 앞섶의 흰 털 줄
    { geometry: capsule(0.045, 0.26), color: COLORS.white, position: [0, 0.52, 0.31], rotation: [-0.35, 0, 0] },
    // 머리
    { geometry: sphere(0.25), color: COLORS.skin, position: [0, 0.9, 0.02] },
    // 수염: 턱을 감싼 큰 덩어리 + 양 볼
    { geometry: sphere(0.2), color: COLORS.white, position: [0, 0.76, 0.14], scale: [1.15, 1, 0.8] },
    { geometry: sphere(0.11), color: COLORS.white, position: [-0.16, 0.84, 0.13] },
    { geometry: sphere(0.11), color: COLORS.white, position: [0.16, 0.84, 0.13] },
    // 콧수염과 코
    { geometry: capsule(0.045, 0.1), color: COLORS.white, position: [-0.07, 0.87, 0.24], rotation: [0, 0, 1.25] },
    { geometry: capsule(0.045, 0.1), color: COLORS.white, position: [0.07, 0.87, 0.24], rotation: [0, 0, -1.25] },
    { geometry: sphere(0.045), color: COLORS.nose, position: [0, 0.92, 0.26] },
    // 눈
    { geometry: sphere(0.03), color: COLORS.black, position: [-0.09, 0.97, 0.225] },
    { geometry: sphere(0.03), color: COLORS.black, position: [0.09, 0.97, 0.225] },
    // 모자: 흰 털 테 + 뒤로 살짝 넘어간 빨간 고깔 + 끝의 흰 방울
    { geometry: new THREE.TorusGeometry(0.235, 0.065, 8, 20), color: COLORS.white, position: [0, 1.06, 0.01], rotation: [Math.PI / 2 - 0.12, 0, 0] },
    { geometry: new THREE.ConeGeometry(0.23, 0.44, 16), color: COLORS.red, position: [0, 1.28, -0.06], rotation: [-0.35, 0, 0.12] },
    { geometry: sphere(0.075), color: COLORS.white, position: [-0.03, 1.48, -0.15] },
    // 팔: 앞으로 뻗어 고삐를 잡은 모습 + 흰 소매 털 + 검은 장갑
    { geometry: capsule(0.085, 0.24), color: COLORS.red, position: [-0.34, 0.5, 0.16], rotation: [1.15, 0, 0.25] },
    { geometry: capsule(0.085, 0.24), color: COLORS.red, position: [0.34, 0.5, 0.16], rotation: [1.15, 0, -0.25] },
    { geometry: sphere(0.1), color: COLORS.white, position: [-0.37, 0.43, 0.33], scale: [1, 0.7, 1] },
    { geometry: sphere(0.1), color: COLORS.white, position: [0.37, 0.43, 0.33], scale: [1, 0.7, 1] },
    { geometry: sphere(0.085), color: COLORS.black, position: [-0.38, 0.4, 0.42] },
    { geometry: sphere(0.085), color: COLORS.black, position: [0.38, 0.4, 0.42] },
    // 다리: 앞으로 뻗고 앉은 모습 + 검은 장화
    { geometry: capsule(0.1, 0.22), color: COLORS.red, position: [-0.16, 0.1, 0.3], rotation: [Math.PI / 2, 0, 0] },
    { geometry: capsule(0.1, 0.22), color: COLORS.red, position: [0.16, 0.1, 0.3], rotation: [Math.PI / 2, 0, 0] },
    { geometry: sphere(0.115), color: COLORS.black, position: [-0.16, 0.13, 0.52], scale: [1, 1.15, 1.1] },
    { geometry: sphere(0.115), color: COLORS.black, position: [0.16, 0.13, 0.52], scale: [1, 1.15, 1.1] },
  ];
  const pieces = parts.map(place);
  const merged = mergeGeometries(pieces);
  pieces.forEach((g) => g.dispose());
  return merged;
}

export function SantaDoll(props: ThreeElements["group"]) {
  const geometry = useMemo(() => buildSanta(), []);
  return (
    <group {...props}>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial vertexColors roughness={0.85} />
      </mesh>
    </group>
  );
}
