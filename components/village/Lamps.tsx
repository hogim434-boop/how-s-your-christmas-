"use client";

// 광장 가장자리를 빙 둘러 서 있는 가로등입니다. (KayKit lantern 모델)
// 위치는 layout.ts의 lampPositions()가 정해 줍니다. (알전구 줄 장식도 같은 위치를 씁니다)
// 밤 모드에서는 등불 유리 안에 따뜻한 빛 덩어리를 넣어, 빛 번짐 효과로 진짜 불이 켜진 것처럼 보이게 합니다.

import { InstancedKit, placement } from "./InstancedKit";
import { useNight } from "./nightContext";
import { LAMP_SCALE, lampPositions } from "@/lib/village/layout";
import * as THREE from "three";
import { useLayoutEffect, useMemo, useRef } from "react";

const POSITIONS = lampPositions();
/** 가로등 자리들. 같은 모델이라 한 번에 그립니다 (InstancedKit) */
const LAMP_MATRICES = POSITIONS.map((p) => placement([p.x, 0, p.z], 0, LAMP_SCALE));

/** 등불 유리 부분의 높이와 크기 (모델을 재서 얻은 값: 높이 3.16~3.51, 반지름 0.3) */
const GLASS = { y: 3.34, size: 0.4 };

/** 불빛 색 (밤에 몇 배로 밝힌 따뜻한 노란색) */
// 시안의 등불 유리: 따뜻한 #ffc77a를 4배(lampGlow 5 × 0.8)로 빛나게
const GLOW_COLOR = new THREE.Color("#ffc77a").multiplyScalar(4);

/** 사진 촬영(촬영 모드)에서만: 구도를 가리는 가로등을 숨깁니다 (window.__photoHideLamps). 평소에는 비어 있습니다 */
const NO_HIDDEN: readonly number[] = [];
function hiddenLamps(): readonly number[] {
  return (typeof window !== "undefined" && window.__photoHideLamps) || NO_HIDDEN;
}

/** 등불 유리 상자 모양 (모든 가로등이 같이 씁니다) */
const GLASS_GEOMETRY = new THREE.BoxGeometry(GLASS.size, GLASS.size * 0.85, GLASS.size);

export function Lamps() {
  const night = useNight();
  const hidden = hiddenLamps();
  const matrices = hidden.length ? LAMP_MATRICES.filter((_, i) => !hidden.includes(i)) : LAMP_MATRICES;
  return (
    <group>
      <InstancedKit pack="kaykit" name="lantern" matrices={matrices} />
      {night && <LampGlass hidden={hidden} />}
    </group>
  );
}

/**
 * 밤에 등불 유리 안에서 빛나는 상자들을 한 번에 그립니다 (InstancedMesh, 그리기 명령 1번).
 * ⚡ 12.10 성능: 예전에는 가로등마다 상자를 따로 그려서 화면에 보이는 가로등 수만큼 그리기 명령이 나갔습니다.
 *    자리·크기·색은 예전과 똑같습니다.
 */
function LampGlass({ hidden }: { hidden: readonly number[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(
    () =>
      POSITIONS.flatMap((p, i) =>
        hidden.includes(i) ? [] : [placement([p.x, GLASS.y * LAMP_SCALE, p.z], 0, LAMP_SCALE)],
      ),
    [hidden],
  );
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    spots.forEach((matrix, i) => m.setMatrixAt(i, matrix));
    m.instanceMatrix.needsUpdate = true;
    // 전체를 감싸는 범위를 다시 계산해야 화면 밖으로 잘못 판단되어 사라지지 않습니다
    m.computeBoundingSphere();
  }, [spots]);
  if (spots.length === 0) return null;
  return (
    <instancedMesh key={spots.length} ref={mesh} args={[GLASS_GEOMETRY, undefined, spots.length]}>
      <meshBasicMaterial color={GLOW_COLOR} toneMapped={false} />
    </instancedMesh>
  );
}
