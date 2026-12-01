"use client";

// 촬영 모드에서만 쓰는 "편지가 트리로 날아가는" 효과입니다. (클립 C27)
// 서비스에는 없는 연출이라 평소 화면에는 나오지 않습니다.
//
// 💡 진짜 조명은 쓰지 않습니다. 봉투는 스스로 밝은 색(meshBasicMaterial),
//    빛나는 꼬리와 도착할 때의 빛 번짐은 "빛나는 점 그림"(softDot)을 겹쳐 그린 것입니다.

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { TREE_HEIGHT } from "@/lib/village/layout";
import { shootState, shootTime } from "@/lib/trailer/shootState";
import { easeInOut } from "@/lib/trailer/camera";
import { softDot } from "../particles";
import { emitSparkle } from "../reveal";

/** 날아가는 시간(초) */
const FLY_SECONDS = 1.7;
/** 꼬리 점 개수 */
const TRAIL = 28;
/** 도착 지점: 대왕별 자리 */
const TARGET = new THREE.Vector3(0, TREE_HEIGHT + 0.6, 0);

export function FlyingLetter() {
  const group = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Sprite>(null);
  const trail = useRef<THREE.Points>(null);
  // 꼬리: 지나온 자리를 차례로 기억합니다
  const history = useRef<THREE.Vector3[]>([]);
  const arrived = useRef(false);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
    return g;
  }, []);

  useFrame(() => {
    const fly = shootState.fly;
    const g = group.current;
    if (!g || !glow.current || !trail.current) return;
    if (!fly) {
      g.visible = false;
      trail.current.visible = false;
      glow.current.visible = false;
      return;
    }
    const k = Math.min(1, (shootTime() - fly.at) / FLY_SECONDS);
    const e = easeInOut(k);
    // 포물선: 출발 → 높이 솟은 중간점 → 별 자리 (2차 베지어 곡선)
    const from = new THREE.Vector3(...fly.from);
    const mid = new THREE.Vector3((from.x + TARGET.x) / 2 + 2, TARGET.y * 0.9, (from.z + TARGET.z) / 2 + 3);
    const pos = from
      .clone()
      .multiplyScalar((1 - e) ** 2)
      .add(mid.clone().multiplyScalar(2 * (1 - e) * e))
      .add(TARGET.clone().multiplyScalar(e * e));
    shootState.letter = [pos.x, pos.y, pos.z];

    // 봉투: 날아가는 동안 보이고, 살짝 흔들리며 돕니다
    g.visible = k < 1;
    g.position.copy(pos);
    g.rotation.set(Math.sin(k * 12) * 0.25, k * Math.PI * 3, Math.sin(k * 9) * 0.2);
    const pop = Math.min(1, k * 6);
    g.scale.setScalar(0.9 * pop);

    // 꼬리
    history.current.unshift(pos.clone());
    if (history.current.length > TRAIL) history.current.length = TRAIL;
    const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
    const colors = geometry.getAttribute("color") as THREE.BufferAttribute;
    for (let i = 0; i < TRAIL; i++) {
      const h = history.current[Math.min(i, history.current.length - 1)];
      positions.setXYZ(i, h.x, h.y, h.z);
      // 뒤로 갈수록 어두워짐 (더해 그리기라 어두우면 안 보임)
      const fade = k < 1 ? (1 - i / TRAIL) ** 1.5 : 0;
      colors.setXYZ(i, 1 * fade, 0.82 * fade, 0.48 * fade);
    }
    positions.needsUpdate = true;
    colors.needsUpdate = true;
    trail.current.visible = true;

    // 도착: 반짝임 + 잠깐 커졌다 사라지는 빛 번짐
    if (k >= 1 && !arrived.current) {
      arrived.current = true;
      emitSparkle(TARGET, 2.4);
      emitSparkle(TARGET.clone().add(new THREE.Vector3(0.8, -0.6, 0.4)), 1.6);
      emitSparkle(TARGET.clone().add(new THREE.Vector3(-0.7, -0.9, -0.3)), 1.6);
    }
    const after = shootTime() - fly.at - FLY_SECONDS;
    glow.current.visible = after > 0 && after < 0.9;
    if (glow.current.visible) {
      glow.current.position.copy(TARGET);
      glow.current.scale.setScalar(2 + after * 9);
      (glow.current.material as THREE.SpriteMaterial).opacity = 0.9 * (1 - after / 0.9);
    }
  });

  return (
    <>
      <group ref={group} visible={false}>
        {/* 봉투 몸통 (크림색) */}
        <mesh>
          <boxGeometry args={[0.9, 0.6, 0.06]} />
          <meshBasicMaterial color="#fff4dc" toneMapped={false} />
        </mesh>
        {/* 빨간 봉인 */}
        <mesh position={[0, -0.02, 0.04]}>
          <circleGeometry args={[0.13, 20]} />
          <meshBasicMaterial color="#d9433b" toneMapped={false} />
        </mesh>
        {/* 봉투 둘레의 빛 */}
        <sprite scale={2.4}>
          <spriteMaterial map={softDot()} color="#ffd27a" transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      </group>
      <points ref={trail} geometry={geometry} visible={false} frustumCulled={false}>
        <pointsMaterial
          map={softDot()}
          size={0.75}
          vertexColors
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          sizeAttenuation
        />
      </points>
      <sprite ref={glow} visible={false}>
        <spriteMaterial map={softDot()} color="#ffd27a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </>
  );
}
