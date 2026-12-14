"use client";

// 촬영 모드에서만 쓰는 「손으로 우체통 구멍에 편지 넣기」의 봉투입니다. (12.7 뽀로로 느낌 쇼츠 2화, 시간표는 lib/trailer/letterPost.ts)
// 서비스에서는 편지 쓰기 창으로 보내서 3D 화면에 이런 모습이 없습니다. 영상용으로만 그립니다.
//
//  ① 손에 쥐기: 오른손(Player.tsx가 shootState.postHands에 적음)에 봉투가 톡 나타나고, 앞 끝은 구멍을 겨눕니다
//  ② 밀어 넣기: 손에 쥔 채로 손과 함께 구멍 속으로 들어갑니다 (후반엔 구멍과 딱 나란하게)
//  ③ 쏙 들어가기: 손을 놓으면 남은 부분이 빨려 들어갑니다. 우체통 앞면보다 안쪽에 들어간 부분은 "자르기 면"(clipping plane)으로 지워서
//     정말 구멍 속으로 들어가는 것처럼 보입니다. 다 들어가면 구멍에서 반짝!
//
// 💡 진짜 조명은 쓰지 않습니다. 봉투는 스스로 밝은 색(meshBasicMaterial), 빛은 "빛나는 점 그림"(softDot)입니다.

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { shootState, shootTime } from "@/lib/trailer/shootState";
import { POST_GAP_IN, POST_IN, envelopeAlign, envelopePhase } from "@/lib/trailer/letterPost";
import { softDot } from "../particles";
import { emitSparkle } from "../reveal";

/** 봉투 크기 (마을 칸): 가로(구멍 방향과 나란히)·두께·세로. 편지 구멍 너비(0.6)보다 조금 좁게 */
const ENVELOPE: [number, number, number] = [0.5, 0.025, 0.34];
/** 봉투를 쥔 자리: 손에서 이만큼 위 */
const HOLD_UP = 0.03;
/** 손에 쥐었을 때 봉투 앞 끝이 겨누는 곳: 구멍 앞면에서 이만큼 안쪽 */
const AIM_DEPTH = 0.3;
/** 손에 쥐었을 때 봉투를 세우는 회전 (밀어 넣는 방향을 축으로 90°). 눕혀 쥐면 옆에서 얇은 막대처럼 보여서 */
const ROLL_HOLD = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
/** 손을 놓은 뒤 더 들어가는 깊이 (봉투 세로보다 길게 → 끝까지 사라짐) */
const DEPTH_IN = ENVELOPE[2] + 0.06;
/** 반짝임 뒤 빛이 퍼지는 시간 */
const GLOW_SECONDS = 0.6;

const UP = new THREE.Vector3(0, 1, 0);
// 매 장면 새로 만들지 않게 하나씩 두고 재사용하는 계산용 값들 (촬영 화면에는 이 부품이 하나뿐입니다)
const FROM = new THREE.Vector3();
const POS = new THREE.Vector3();
const SLOT = new THREE.Vector3();
const AIM = new THREE.Vector3();
const ALIGNED = new THREE.Vector3();
const XAXIS = new THREE.Vector3();
const YAXIS = new THREE.Vector3();
const ZAXIS = new THREE.Vector3();
const STRAIGHT = new THREE.Quaternion();
const AIMED = new THREE.Quaternion();
const NORMAL = new THREE.Vector3();
const SIDE = new THREE.Vector3();
const BASIS = new THREE.Matrix4();
/** 우체통 앞면에서 안쪽(우체통 속)을 지우는 면. 봉투 재질만 씁니다 */
const CLIP_PLANE = new THREE.Plane();

export function LetterPost() {
  const group = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Sprite>(null);
  const sparkled = useRef<object | null>(null);
  const getState = useThree((state) => state.get);
  const materials = useMemo(
    () => ({
      body: new THREE.MeshBasicMaterial({ color: "#fff4dc", toneMapped: false, fog: false, clippingPlanes: [CLIP_PLANE] }),
      flap: new THREE.MeshBasicMaterial({ color: "#f1dfbd", toneMapped: false, fog: false, clippingPlanes: [CLIP_PLANE] }),
      seal: new THREE.MeshBasicMaterial({ color: "#d9433b", toneMapped: false, fog: false, clippingPlanes: [CLIP_PLANE] }),
    }),
    [],
  );
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);
  // 재질마다 자르기 면을 쓰려면 그리는 장치에서 켜 둬야 합니다 (촬영 모드에서만 이 부품이 있습니다)
  useEffect(() => {
    const renderer = getState().gl;
    const before = renderer.localClippingEnabled;
    renderer.localClippingEnabled = true;
    return () => {
      renderer.localClippingEnabled = before;
    };
  }, [getState]);

  useFrame(() => {
    const g = group.current;
    const post = shootState.post;
    if (!g || !glow.current) return;
    if (!post) {
      g.visible = false;
      glow.current.visible = false;
      return;
    }
    const t = shootTime() - post.at;
    const [fx, fz] = post.facing;
    // 우체통 앞면이 보는 방향과, 구멍과 나란한 옆 방향
    NORMAL.set(fx, 0, fz);
    SIDE.crossVectors(UP, NORMAL).normalize();
    // 편지 구멍 입구 (우체통 앞면)
    SLOT.set(post.mailbox[0] + fx * post.slotFront, post.slotY, post.mailbox[2] + fz * post.slotFront);
    // 앞면보다 안쪽(우체통 속)은 지웁니다: 남기는 쪽 = 앞면이 보는 방향
    CLIP_PLANE.setFromNormalAndCoplanarPoint(NORMAL, SLOT);
    const phase = envelopePhase(t);
    g.visible = phase.stage !== "hidden";
    let scale = 1;
    // 구멍과 딱 나란한 방향 (봉투의 가로 = 구멍과 나란한 옆, 앞 끝 = 우체통 안쪽)
    BASIS.makeBasis(SIDE, UP, NORMAL);
    STRAIGHT.setFromRotationMatrix(BASIS);
    if (phase.stage === "hand") {
      // 손에 쥔 채로: 뒤 끝은 손, 앞 끝은 구멍 속을 겨눔
      const hands = shootState.postHands;
      if (hands) FROM.set(hands[0], hands[1] + HOLD_UP, hands[2]);
      AIM.copy(SLOT).addScaledVector(NORMAL, -AIM_DEPTH).sub(FROM).normalize();
      ZAXIS.copy(AIM).negate();
      XAXIS.crossVectors(UP, ZAXIS).normalize();
      YAXIS.crossVectors(ZAXIS, XAXIS);
      BASIS.makeBasis(XAXIS, YAXIS, ZAXIS);
      AIMED.setFromRotationMatrix(BASIS);
      // 손에 쥐었을 때는 봉투를 세워 앞면(빨간 봉인)이 보이게 → 구멍에 맞추며 눕힘 (아래 slerp)
      AIMED.multiply(ROLL_HOLD);
      // 밀어 넣는 후반에는 구멍 정면 줄에 딱 맞춰 들어가게 (손과 같이 움직이는 느낌은 유지)
      const align = envelopeAlign(t);
      // 구멍 정면 줄 위, 손과 같은 거리의 점 (손이 구멍에 닿을수록 둘이 같아짐)
      ALIGNED.copy(SLOT).addScaledVector(NORMAL, Math.max(POST_GAP_IN, (FROM.x - SLOT.x) * NORMAL.x + (FROM.z - SLOT.z) * NORMAL.z));
      POS.lerpVectors(FROM, ALIGNED, align);
      g.quaternion.slerpQuaternions(AIMED, STRAIGHT, align);
      // 톡 나타나기 (살짝 크게 튀었다가 제자리)
      const k = phase.k;
      scale = k < 1 ? Math.sin((k * Math.PI) / 2) * (1 + 0.25 * Math.sin(k * Math.PI)) : 1;
    } else if (phase.stage === "in") {
      // 손을 놓으면 남은 부분이 구멍 안으로 쏙
      POS.copy(SLOT).addScaledVector(NORMAL, POST_GAP_IN - (POST_GAP_IN + DEPTH_IN) * phase.k);
      g.quaternion.copy(STRAIGHT);
    }
    g.position.copy(POS);
    g.scale.setScalar(scale);

    // 다 들어간 순간: 구멍에서 반짝 + 잠깐 퍼지는 빛 (이 넣기에 한 번만)
    if (t >= POST_IN && sparkled.current !== post) {
      sparkled.current = post;
      emitSparkle(SLOT.clone().addScaledVector(NORMAL, 0.08), 1.1);
    }
    const after = t - POST_IN;
    glow.current.visible = after > 0 && after < GLOW_SECONDS;
    if (glow.current.visible) {
      glow.current.position.copy(SLOT).addScaledVector(NORMAL, 0.1);
      glow.current.scale.setScalar(0.6 + after * 2.5);
      (glow.current.material as THREE.SpriteMaterial).opacity = 0.85 * (1 - after / GLOW_SECONDS);
    }
  });

  const [w, h, d] = ENVELOPE;
  return (
    <>
      <group ref={group} visible={false}>
        {/* 몸통: 앞(구멍 쪽, -Z)으로 반만큼 옮겨, 뒤쪽 끝을 쥔 모양 */}
        <group position={[0, 0, -d / 2]}>
          <mesh material={materials.body}>
            <boxGeometry args={[w, h, d]} />
          </mesh>
          {/* 윗면의 덮개 (세모) */}
          <mesh material={materials.flap} position={[0, h / 2 + 0.002, d * 0.12]} rotation={[-Math.PI / 2, 0, Math.PI]}>
            <circleGeometry args={[w * 0.5, 3, Math.PI / 2]} />
          </mesh>
          {/* 빨간 봉인 */}
          <mesh material={materials.seal} position={[0, h / 2 + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.055, 20]} />
          </mesh>
          {/* 아랫면에도 봉인 (어느 쪽에서 봐도 봉투로 보이게) */}
          <mesh material={materials.seal} position={[0, -h / 2 - 0.004, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.055, 20]} />
          </mesh>
        </group>
      </group>
      <sprite ref={glow} visible={false}>
        <spriteMaterial map={softDot()} color="#ffd27a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </>
  );
}
