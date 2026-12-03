"use client";

// 사진 촬영(촬영 모드)에서만 쓰는 소품들입니다. 인스타 캐러셀 사진의 구도를 채우려고 장면에 덧놓습니다.
// 페이지를 열기 전에 window 값으로 넣어 두면 그 자리에 그립니다. 평소 화면에는 아무것도 그리지 않습니다.
//  - window.__photoProps: 모델 소품 (예: 앞쪽에 흐리게 걸칠 눈 덮인 작은 전나무·울타리)
//  - window.__photoPrints: 눈 위 발자국
//  - window.__photoLetter: 우체통에 넣는 순간의 빨간 편지 봉투
//
// 💡 진짜 조명은 쓰지 않습니다. 봉투·발자국은 조명과 상관없는 색(meshBasicMaterial)으로 그립니다.

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { FENCE_MARGIN, houseSlots, ringRadius } from "@/lib/village/layout";
import { createTerrain } from "@/lib/village/terrain";
import { SHOOT_RESIDENTS } from "@/lib/trailer/clips";

export type PhotoProp = { url: string; pos: [number, number, number]; rotY?: number; scale?: number };
export type PhotoPrint = { x: number; z: number; rot: number; y?: number };
export type PhotoLetter = { pos: [number, number, number]; rotY: number; tilt?: number };

declare global {
  interface Window {
    __photoProps?: PhotoProp[];
    __photoPrints?: PhotoPrint[];
    __photoLetter?: PhotoLetter;
    /** 광장의 눈사람·눈덩이 더미를 숨길지 (구도에 덩어리처럼 보일 때) */
    __photoHideAmbient?: boolean;
    /** 발자국 색과 진하기 (기본 #4a5282, 0.7) */
    __photoPrintLook?: { color: string; opacity: number; scale?: number };
  }
}

function Prop({ url, pos, rotY = 0, scale = 1 }: PhotoProp) {
  const { scene } = useGLTF(url);
  const object = useMemo(() => scene.clone(true), [scene]);
  return <primitive object={object} position={pos} rotation={[0, rotY, 0]} scale={scale} />;
}

/** 눈밭 높이에 맞춰 놓는 소품 (pos의 y는 땅에서 띄울 높이) */
function GroundProp({ heightAt, ...p }: PhotoProp & { heightAt: (x: number, z: number) => number }) {
  return <Prop {...p} pos={[p.pos[0], heightAt(p.pos[0], p.pos[2]) + p.pos[1], p.pos[2]]} />;
}

/** 발자국 하나 (눈이 살짝 눌린 푸른 그림자 타원). 크기는 캐릭터 발(약 0.3칸)에 맞춤 */
const PRINT_MATERIAL = new THREE.MeshBasicMaterial({ color: "#4a5282", transparent: true, opacity: 0.7, depthWrite: false });
const PRINT_GEOMETRY = new THREE.CircleGeometry(0.5, 20);

/** 촬영 마을(6명)의 눈밭 높이. VillageScene과 같은 값으로 만들어서, 발자국이 울퉁불퉁한 눈밭 위에 붙게 합니다 */
function useShootHeightAt() {
  return useMemo(() => {
    const fence = ringRadius(SHOOT_RESIDENTS) + FENCE_MARGIN;
    return createTerrain(houseSlots(SHOOT_RESIDENTS), fence, fence + 30).heightAt;
  }, []);
}

export function PhotoProps() {
  const heightAt = useShootHeightAt();
  // 발자국 색·진하기 (window.__photoPrintLook). 눈 색과 너무 비슷하면 안 보여서 사진마다 맞춥니다
  const look = typeof window !== "undefined" ? window.__photoPrintLook : undefined;
  if (look) {
    PRINT_MATERIAL.color.set(look.color);
    PRINT_MATERIAL.opacity = look.opacity;
  }
  const props = typeof window !== "undefined" ? window.__photoProps : undefined;
  const prints = typeof window !== "undefined" ? window.__photoPrints : undefined;
  const letter = typeof window !== "undefined" ? window.__photoLetter : undefined;
  return (
    <>
      {props?.map((p, i) => <GroundProp key={i} heightAt={heightAt} {...p} />)}
      {prints?.map((p, i) => (
        <mesh
          key={i}
          geometry={PRINT_GEOMETRY}
          material={PRINT_MATERIAL}
          position={[p.x, p.y ?? heightAt(p.x, p.z) + 0.04, p.z]}
          rotation={[-Math.PI / 2, 0, p.rot]}
          scale={[0.44 * (look?.scale ?? 1), 0.72 * (look?.scale ?? 1), 1]}
          renderOrder={1}
        />
      ))}
      {letter && (
        <group position={letter.pos} rotation={[letter.tilt ?? 0, letter.rotY, 0]}>
          {/* 빨간 봉투 */}
          <mesh>
            <boxGeometry args={[0.5, 0.34, 0.04]} />
            <meshBasicMaterial color="#c8423c" toneMapped={false} />
          </mesh>
          {/* 봉투 덮개 선 (크림색 V) */}
          <mesh position={[-0.125, 0.095, 0.022]} rotation={[0, 0, -0.54]}>
            <planeGeometry args={[0.29, 0.025]} />
            <meshBasicMaterial color="#f6e7cf" toneMapped={false} />
          </mesh>
          <mesh position={[0.125, 0.095, 0.022]} rotation={[0, 0, 0.54]}>
            <planeGeometry args={[0.29, 0.025]} />
            <meshBasicMaterial color="#f6e7cf" toneMapped={false} />
          </mesh>
        </group>
      )}
    </>
  );
}
