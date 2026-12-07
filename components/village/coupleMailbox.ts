// 커플 마을 전용 우체통 겉모양: 통통한 하트 (12.7 사용자가 시안 A 선택)
// 친구 마을 우체통(Mailbox.tsx의 PARTS)과 같은 방식으로 부품을 한 덩어리로 합치고, 색은 꼭짓점마다 적어 둡니다.
// 앞면은 +z 방향입니다. 모양을 바꾸고 싶으면 아래 piecesOf 표만 고치면 됩니다.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** 커플 우체통의 "보냄" 불 높이 (우체통 안쪽 좌표). 하트 위 눈보다 조금 위 */
export const COUPLE_BULB_Y = 1.8;

const COLORS = {
  post: "#7b4a2a",
  heart: "#c8324a",
  snow: "#f4ead2",
  slot: "#3a2230",
};

type Piece = {
  geo: THREE.BufferGeometry;
  color: string;
  at: [number, number, number];
  scale?: [number, number, number];
};

/** 하트 모양 그림 (가운데가 0, 폭 약 1, 아래 끝이 y -0.5) */
function heartShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.25);
  s.bezierCurveTo(0, 0.45, -0.5, 0.5, -0.5, 0.15);
  s.bezierCurveTo(-0.5, -0.15, -0.15, -0.3, 0, -0.5);
  s.bezierCurveTo(0.15, -0.3, 0.5, -0.15, 0.5, 0.15);
  s.bezierCurveTo(0.5, 0.5, 0, 0.45, 0, 0.25);
  return s;
}

/**
 * 하트 그림을 두께 있게 밀어낸 모양 (쿠키 틀로 반죽을 찍어 내듯, ExtrudeGeometry).
 * bevel: 모서리를 둥글게 깎는 정도. 앞뒤 가운데가 z 0이 되게 옮깁니다
 */
function heartGeo(depth: number, bevel: number) {
  const g = new THREE.ExtrudeGeometry(heartShape(), {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 24,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

function pieces(): Piece[] {
  const snow = () => new THREE.SphereGeometry(1, 20, 12);
  return [
    // 기둥
    { geo: new RoundedBoxGeometry(0.2, 0.85, 0.2, 3, 0.05), color: COLORS.post, at: [0, 0.42, 0] },
    // 몸통: 통통한 하트
    { geo: heartGeo(0.36, 0.07), color: COLORS.heart, at: [0, 1.22, 0], scale: [0.95, 0.95, 1] },
    // 하트의 볼록한 두 곳 위에 쌓인 눈
    { geo: snow(), color: COLORS.snow, at: [-0.24, 1.645, 0], scale: [0.24, 0.1, 0.25] },
    { geo: snow(), color: COLORS.snow, at: [0.24, 1.645, 0], scale: [0.24, 0.1, 0.25] },
    // 편지 구멍
    { geo: new RoundedBoxGeometry(0.34, 0.06, 0.04, 3, 0.02), color: COLORS.slot, at: [0, 1.25, 0.26] },
    // 편지 구멍 아래 작은 흰 하트
    { geo: heartGeo(0.03, 0.01), color: COLORS.snow, at: [0, 1.06, 0.26], scale: [0.16, 0.16, 1] },
  ];
}

let geometry: THREE.BufferGeometry | null = null;

/** 커플 우체통 모양 (모든 커플 우체통이 같이 씁니다) */
export function getCoupleMailboxGeometry() {
  if (geometry) return geometry;
  const color = new THREE.Color();
  const parts = pieces().map((p) => {
    // 부품을 합치려면 속성 종류가 같아야 해서, 모두 "점 따로 적기" 형태로 맞추고 위치·방향(normal)만 남깁니다
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    p.geo.dispose();
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p.at), new THREE.Quaternion(), new THREE.Vector3(...(p.scale ?? [1, 1, 1]))));
    color.set(p.color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  });
  const merged = mergeGeometries(parts);
  // 위치·방향·색이 모두 같은 점을 하나로 합칩니다 (친구 마을 우체통과 같은 12.1 성능 개선)
  geometry = mergeVertices(merged, 1e-6);
  parts.forEach((g) => g.dispose());
  merged.dispose();
  return geometry;
}
