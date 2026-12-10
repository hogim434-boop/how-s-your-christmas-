"use client";

// 두 점 사이에 처지게 걸린 알록달록 전구 줄입니다. (가로등 사이에 사용)
// 11.29 사용자 요청: 둥근 구슬만 떠 있던 모습을 실제 전등줄(파티 전구 줄)처럼 바꿨습니다.
//   - 전구: 검은 소켓(끼우는 꼭지) 아래에 물방울 모양 유리알이 매달린 모양
//   - 전선: 전구들을 잇는 검은 줄 (Decorations.tsx의 StringLights가 모든 줄을 한 번에 그립니다)
// 밤 모드에서는 전구가 스스로 빛나는 것처럼 밝아지고, 빛 번짐 효과로 주변에 은은히 퍼집니다.
// 모든 줄의 전구를 한 번에 그리는(InstancedMesh) 방식이라 가볍습니다. (12.10: 줄마다 1번 → 전체 1번)

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { VILLAGE_COLORS } from "@/lib/village/theme";
import { NIGHT_GLOW, useNight } from "./nightContext";
import { useInstancedReveal } from "./reveal";

/** 전구 색 돌려쓰기 */
export const BULB_COLORS = ["#e8504a", "#ffd45c", "#4fb477", "#6c9be8", ...VILLAGE_COLORS.ornaments];

/**
 * 전등줄 전구의 옆모습 치수입니다. 유리알의 가장 굵은 곳 반지름을 1로 본 비율이고, 실제 크기는 size로 곱합니다.
 * 전선에 닿는 점이 높이 0, 아래(-)로 매달립니다.
 */
const FESTOON = {
  /** 소켓(검은 꼭지)의 반지름과 길이 */
  socketRadius: 0.5,
  socket: 0.75,
  /** 유리알 길이 (소켓 끝 ~ 맨 아래) */
  glass: 2.3,
  /** 소켓 색: 전구 색의 이만큼만 남겨 거의 검게 */
  socketShade: 0.1,
};

let festoonGeometry: THREE.BufferGeometry | null = null;

/**
 * 전등줄 전구 모양(소켓 + 물방울 유리알)을 돌려줍니다. 한 번만 만들어 모든 줄이 같이 씁니다.
 * 💡 옆모습 선을 한 바퀴 돌려 입체를 만드는 방법(LatheGeometry)입니다. 도자기 물레와 같은 원리입니다.
 * 💡 꼭짓점 색(vertex color)은 전구 색에 곱해집니다: 소켓은 0.1배(거의 검정), 유리는 위쪽 0.8배 → 아래 1배.
 */
export function festoonBulbGeometry(): THREE.BufferGeometry {
  if (festoonGeometry) return festoonGeometry;
  const { socketRadius: r, socket, glass } = FESTOON;
  const bottom = -(socket + glass);
  // [반지름, 높이] 아래에서 위로. 목은 가늘고 아래가 통통한 전구 모양
  const outline: [number, number][] = [
    [0, bottom],
    [0.5, bottom + 0.12],
    [0.87, bottom + 0.5],
    [1, bottom + 1.0],
    [0.9, bottom + 1.5],
    [0.66, bottom + 1.95],
    [r * 0.95, -socket],
    [r, -socket],
    [r, 0],
    [0, 0],
  ];
  const geometry = new THREE.LatheGeometry(
    outline.map(([radius, y]) => new THREE.Vector2(radius, y)),
    10,
  );
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const shade = y >= -socket - 0.001 ? FESTOON.socketShade : 0.8 + 0.2 * Math.min(1, (-socket - y) / (glass * 0.6));
    colors.set([shade, shade, shade], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  festoonGeometry = geometry;
  return geometry;
}

type Point = [number, number, number];

/** 처진 줄 위의 한 점. t는 줄의 처음(0)부터 끝(1)까지의 위치입니다. 가운데일수록 아래로 내려갑니다 (포물선) */
export function stringPoint(from: Point, to: Point, sag: number, t: number, target: THREE.Vector3): THREE.Vector3 {
  const droop = sag * 4 * t * (1 - t);
  return target.set(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - droop, from[2] + (to[2] - from[2]) * t);
}

/** 전구 줄 하나: 시작점과 끝점 */
export type BulbStringSpan = { from: Point; to: Point };

interface BulbStringsProps {
  /** 그릴 줄들 */
  strings: readonly BulbStringSpan[];
  /** 가운데가 아래로 처지는 정도 */
  sag?: number;
  /** 줄 하나의 전구 개수 */
  count?: number;
  /** 전구 크기 (유리알의 가장 굵은 곳 반지름) */
  size?: number;
  /**
   * 새로 생길 때의 등장 연출: 생기는 단계와, 줄마다 켜지기 시작하는 시간 간격(초).
   * s번째 줄은 s × gap 초 뒤부터 전구가 하나씩 켜집니다. 없으면 연출하지 않습니다
   */
  reveal?: { stage: number; gap: number };
}

/**
 * 여러 줄의 전구를 "한 번에" 그립니다 (InstancedMesh 하나, 그리기 명령 1번).
 * ⚡ 12.10 성능: 예전에는 줄마다 따로 그려서 가로등 사이 8줄이면 그리기 명령이 8번 나갔습니다.
 *    전구 자리·색·켜지는 순서는 예전과 똑같고, 모든 줄의 전구를 한 묶음에 담기만 합니다.
 */
export function BulbStrings({ strings, sag = 0.6, count = 9, size = 0.13, reveal }: BulbStringsProps) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const night = useNight();
  const total = strings.length * count;

  // 전구 위치·색을 한 번 정해 줍니다
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    const point = new THREE.Vector3();
    const tilt = new THREE.Quaternion();
    const lean = new THREE.Euler();
    const scale = new THREE.Vector3(size, size, size);
    strings.forEach(({ from, to }, s) => {
      for (let i = 0; i < count; i++) {
        stringPoint(from, to, sag, (i + 0.5) / count, point);
        // 전구마다 살짝 다른 쪽으로 기울여, 자로 잰 듯 똑바르지 않고 실제로 매달린 것처럼 보이게 합니다
        lean.set(Math.sin(i * 12.9898) * 0.16, 0, Math.sin(i * 78.233 + 1.7) * 0.16);
        const j = s * count + i;
        m.setMatrixAt(j, matrix.compose(point, tilt.setFromEuler(lean), scale));
        // 밤에는 색을 몇 배로 밝혀서 빛 번짐 효과가 불빛처럼 퍼뜨리게 합니다
        m.setColorAt(j, color.set(BULB_COLORS[i % BULB_COLORS.length]).multiplyScalar(night ? NIGHT_GLOW : 1));
      }
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [strings, sag, count, size, night]);
  // 새로 생길 때: 줄마다 차례로, 전구가 줄을 따라 하나씩 켜집니다 (reveal이 없으면 99단계 = 연출 없음)
  const gap = reveal?.gap ?? 0;
  useInstancedReveal(mesh, {
    stage: reveal?.stage ?? 99,
    delayOf: (j) => Math.floor(j / count) * gap + (j % count) * 0.035,
    seconds: 0.2,
  });

  if (total === 0) return null;
  return (
    // 줄 수가 바뀌면 새로 만듭니다 (InstancedMesh는 만들 때 개수가 정해집니다)
    <instancedMesh key={total} ref={mesh} args={[festoonBulbGeometry(), undefined, total]} frustumCulled={false}>
      {/* meshBasicMaterial: 조명과 상관없이 불 켜진 것처럼 밝게 보입니다 */}
      {/* vertexColors: 모양에 칠해 둔 명암(검은 소켓, 유리)을 전구 색에 곱합니다 */}
      {/* toneMapped={false}: 밝기 정리 단계에서 빛이 눌리지 않게 → 밤에 더 또렷이 빛남 */}
      <meshBasicMaterial vertexColors toneMapped={false} />
    </instancedMesh>
  );
}
