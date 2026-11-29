"use client";

// 달리는(나는) 루돌프입니다. (11.29 사용자 요청: 날 때 루돌프가 멈춰 있어서 어색함)
//
// 실제 사슴·말이 달리는 모습(갤럽)을 찾아보고 옮겼습니다.
//  - 네 다리가 모두 땅에서 떨어지는 순간이 있고, 그 앞뒤로 두 자세를 오갑니다
//      · 쭉 뻗기: 앞다리는 앞으로, 뒷다리는 뒤로 길게 뻗음
//      · 모으기 : 네 다리를 배 밑으로 접어 모음
//  - 왼쪽·오른쪽 다리는 동시에 움직이지 않고 조금 어긋납니다 (사슴은 "돌려 딛는" 갤럽)
//  - 몸통도 가만히 있지 않고 뻗을 때 앞이 들리고 모을 때 숙여지며, 위아래로 출렁입니다
//
// 루돌프 모델은 뼈대 없는 한 덩어리라서, 다리에 해당하는 점들만 골라
// 엉덩이·어깨를 축으로 직접 돌려 줍니다. 점이 1,600개쯤이라 계산은 가볍습니다.

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, type ThreeElements } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { modelUrl } from "./Kit";

/** 바깥(썰매)에서 매 장면 알려 주는 값. amount: 얼마나 힘차게(0 = 서 있음, 1 = 전속력) / phase: 발 구르기 진행(라디안) */
export type Gallop = { amount: number; phase: number };

/**
 * 다리 모양 (모델 기준 치수. 재어 보니 다리는 높이 0 ~ 0.3, 뒷다리 z ≈ -0.35, 앞다리 z ≈ -0.03)
 * hipY: 다리가 몸에 붙는 높이(돌리는 축) / blend: 축 아래로 이만큼 내려가면 완전히 다리로 봄
 * split: 이 z보다 앞이면 앞다리 / swing: 앞뒤로 젓는 각도 / tuck: 모을 때 다리를 당겨 올리는 정도
 * offset: 왼쪽·오른쪽 다리가 어긋나는 정도(라디안)
 */
const LEG = { hipY: 0.33, blend: 0.14, split: -0.19, frontZ: -0.03, hindZ: -0.35, swing: 1.0, tuck: 0.22, offset: 0.55 };

type Props = ThreeElements["group"] & { gallop: RefObject<Gallop> };

export function GallopingReindeer({ gallop, ...props }: Props) {
  const { scene } = useGLTF(modelUrl("kenney", "reindeer"));
  const body = useRef<THREE.Group>(null);

  // 모델을 복사하고, 점 위치를 바꿀 수 있게 모양(geometry)도 따로 복사합니다 (다른 곳의 루돌프는 그대로)
  const { object, geometry, rest } = useMemo(() => {
    const copy = scene.clone(true);
    let found: THREE.BufferGeometry | null = null;
    copy.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || found) return;
      found = mesh.geometry.clone();
      mesh.geometry = found;
    });
    const g = found as THREE.BufferGeometry | null;
    // 원래 자리(서 있는 자세)를 기억해 둡니다
    const position = g?.getAttribute("position");
    const base = new Float32Array((position?.count ?? 0) * 3);
    for (let i = 0; position && i < position.count; i++) {
      base.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
    }
    return { object: copy, geometry: g, rest: base };
  }, [scene]);
  useEffect(() => () => geometry?.dispose(), [geometry]);

  const posed = useRef(false);
  useFrame(() => {
    const position = geometry?.getAttribute("position");
    const g = body.current;
    if (!position || !g) return;
    const { amount, phase } = gallop.current;
    if (amount <= 0 && !posed.current) return; // 서 있을 때는 아무것도 하지 않습니다
    posed.current = amount > 0;

    // 몸통: 뻗을 때 앞이 들리고 살짝 떠오릅니다
    g.rotation.x = -0.16 * amount * Math.sin(phase);
    g.position.y = 0.1 * amount * Math.sin(phase + 0.5);

    for (let i = 0; i < position.count; i++) {
      const x = rest[i * 3];
      const y = rest[i * 3 + 1];
      const z = rest[i * 3 + 2];
      const weight = Math.min(1, (LEG.hipY - y) / LEG.blend);
      if (weight <= 0) continue; // 몸통·머리는 그대로
      const front = z > LEG.split;
      const pivotZ = front ? LEG.frontZ : LEG.hindZ;
      // 왼쪽·오른쪽을 조금 어긋나게
      const p = phase + (x > 0 ? LEG.offset : 0);
      const stretch = Math.sin(p); // +1 = 쭉 뻗기, -1 = 모으기
      // 뻗을 때 앞다리는 앞(+z)으로, 뒷다리는 뒤(-z)로. 💡 x축 회전은 음수일 때 발이 앞으로 갑니다
      const angle = (front ? -1 : 1) * LEG.swing * stretch * amount * weight;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const dy = y - LEG.hipY;
      const dz = z - pivotZ;
      // 모을 때는 다리를 배 쪽으로 당겨 올립니다
      const lift = LEG.tuck * Math.max(0, -stretch) * amount * weight * -dy;
      position.setXYZ(i, x, LEG.hipY + dy * cos - dz * sin + lift, pivotZ + dy * sin + dz * cos);
    }
    position.needsUpdate = true;
  });

  return (
    <group {...props}>
      <group ref={body}>
        <primitive object={object} />
      </group>
    </group>
  );
}
