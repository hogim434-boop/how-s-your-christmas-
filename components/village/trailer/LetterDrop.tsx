"use client";

// 촬영 모드에서만 쓰는 "편지가 우체통에 쏙 들어가는" 효과입니다. (클립 V02, 「산타의 편지」 릴스)
// 서비스에서는 편지를 편지 쓰기 창에서 보내서 3D 화면에는 들어가는 모습이 없습니다.
// 그래서 릴스용으로만, 우체통 위에 봉투가 톡 나타나 우체통 안으로 쏙 내려가는 모습을 그립니다.
// 봉투는 늘 카메라를 보게 세워서, 어느 각도에서 찍어도 잘 보입니다.
//
// 💡 진짜 조명은 쓰지 않습니다. 봉투는 스스로 밝은 색(meshBasicMaterial),
//    빛은 "빛나는 점 그림"(softDot)을 겹쳐 그린 것입니다. (FlyingLetter와 같은 방식)

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { shootState, shootTime } from "@/lib/trailer/shootState";
import { easeInOut, easeOut } from "@/lib/trailer/camera";
import { softDot } from "../particles";
import { emitSparkle } from "../reveal";

/** 나타나기(톡) */
const POP_SECONDS = 0.18;
/** 입구 앞에서 잠깐 멈춤 */
const HOLD_SECONDS = 0.12;
/** 우체통 안으로 내려가기 */
const SLIDE_SECONDS = 0.32;
/** 우체통 지붕 높이 (땅에서). 우체통 모델 크기(1.5배)에 맞춘 값이라, 미리보기 사진을 보고 조정합니다 */
const TOP_HEIGHT = 2.05;
/** 봉투가 처음 나타나는 높이: 지붕에서 이만큼 위 */
const START_UP = 0.5;

export function LetterDrop() {
  const group = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Sprite>(null);
  const arrived = useRef(false);
  const camera = useThree((state) => state.camera);

  useFrame(() => {
    const drop = shootState.drop;
    const g = group.current;
    if (!g || !glow.current) return;
    if (!drop) {
      g.visible = false;
      glow.current.visible = false;
      return;
    }
    const t = shootTime() - drop.at;
    const [mx, , mz] = drop.mailbox;
    // 지붕 가운데보다 살짝 광장 쪽(입구 쪽)으로
    const [dx, dz] = drop.toward;
    const slot = new THREE.Vector3(mx + dx * 0.15, TOP_HEIGHT, mz + dz * 0.15);
    const start = slot.clone().setY(TOP_HEIGHT + START_UP);
    const slideFrom = POP_SECONDS + HOLD_SECONDS;
    const k = THREE.MathUtils.clamp((t - slideFrom) / SLIDE_SECONDS, 0, 1);
    const e = easeInOut(k);

    // 봉투: 카메라를 보게 세우고, 톡 나타나서 살짝 흔들리다가 우체통 안으로 내려가며 작아집니다
    g.visible = t >= 0 && k < 1;
    g.position.lerpVectors(start, slot, e);
    g.quaternion.copy(camera.quaternion);
    g.rotateZ(Math.sin(Math.min(t, slideFrom) * 18) * 0.12 * (1 - e));
    const pop = easeOut(THREE.MathUtils.clamp(t / POP_SECONDS, 0, 1));
    g.scale.setScalar(0.8 * pop * (1 - e * 0.6));

    // 들어간 순간: 입구에 작은 반짝임 하나 + 잠깐 퍼지는 빛
    if (k >= 1 && !arrived.current) {
      arrived.current = true;
      emitSparkle(slot, 1.1);
    }
    const after = t - slideFrom - SLIDE_SECONDS;
    glow.current.visible = after > 0 && after < 0.6;
    if (glow.current.visible) {
      glow.current.position.copy(slot);
      glow.current.scale.setScalar(0.8 + after * 3.5);
      (glow.current.material as THREE.SpriteMaterial).opacity = 0.85 * (1 - after / 0.6);
    }
  });

  return (
    <>
      <group ref={group} visible={false}>
        {/* 봉투 몸통 (크림색) */}
        <mesh>
          <boxGeometry args={[0.9, 0.6, 0.06]} />
          <meshBasicMaterial color="#fff4dc" toneMapped={false} fog={false} />
        </mesh>
        {/* 빨간 봉인 */}
        <mesh position={[0, -0.02, 0.04]}>
          <circleGeometry args={[0.12, 20]} />
          <meshBasicMaterial color="#d9433b" toneMapped={false} fog={false} />
        </mesh>
        {/* 봉투 둘레의 은은한 빛 */}
        <sprite scale={1.6}>
          <spriteMaterial map={softDot()} color="#ffd27a" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      </group>
      <sprite ref={glow} visible={false}>
        <spriteMaterial map={softDot()} color="#ffd27a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </>
  );
}
