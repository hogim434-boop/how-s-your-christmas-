"use client";

// 개발용: 업그레이드 볼 오너먼트 6종을 참고 그림과 같은 배치(3×2)로 크게 보여 주는 3D 장면입니다.
// 마을에서 쓰는 것과 똑같은 모양(upgradedGeometry)·재질(upgradedMaterial)·조명 값을 씁니다. (VillageScene.tsx, NightAtmosphere.tsx)

import { useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { ORNAMENT_NIGHT } from "./Decorations";
import { SkyEffects } from "./SkyEffects";
import { upgradedGeometry, upgradedMaterial, type UpgradeKind } from "./upgradedOrnaments";
import { SKY_THEMES } from "@/lib/village/theme";

/** 볼 6종: 참고 그림의 배치(윗줄 왼쪽부터, 아랫줄 왼쪽부터)와 실제 걸리는 자리(종류, 순번) */
const GRID: { kind: UpgradeKind; index: number; radius: number }[] = [
  { kind: "red_bauble", index: 0, radius: 0.42 }, // 타탄 볼
  { kind: "green_bauble", index: 0, radius: 0.33 }, // 눈꽃 초록 볼
  { kind: "red_bauble", index: 2, radius: 0.42 }, // 금색 볼
  { kind: "green_bauble", index: 1, radius: 0.33 }, // 솔가지 크림 볼
  { kind: "red_bauble", index: 1, radius: 0.42 }, // 금별 빨간 볼
  { kind: "green_bauble", index: 2, radius: 0.33 }, // 타탄 띠 초록 볼
];

/** 화면에서 모든 볼의 공 반지름을 이 값으로 맞춰 보여 줍니다 (실제 마을에서는 빨간 쪽이 조금 더 큽니다) */
const SHOWN_RADIUS = 0.5;
const COLUMN_GAP = 1.5;
const ROW_GAP = 1.85;

export default function OrnamentPreview({ night, rotation }: { night: boolean; rotation: number }) {
  // 마을의 Decorations 와 같이, 밤에는 공용 재질의 빛나는 정도를 올립니다
  useEffect(() => {
    upgradedMaterial().emissiveIntensity = night ? ORNAMENT_NIGHT.self : 0;
  }, [night]);
  const sky = night ? SKY_THEMES.night.sky : SKY_THEMES.day.sky;
  return (
    <div className="h-dvh w-full">
      <Canvas dpr={[1, 2]} camera={{ fov: 30, position: [0, -0.1, 8], near: 0.5, far: 60 }} gl={{ stencil: true }}>
        <color attach="background" args={[sky]} />
        {night ? (
          <>
            {/* 밤 조명 (NightAtmosphere.tsx 와 같은 값) + 마을과 같은 화면 필터(빛 번짐 등) */}
            <hemisphereLight args={["#9fb2f0", "#2c3566", 1.0]} />
            <directionalLight position={[-6, 12, 5]} color="#b9c7ff" intensity={0.9} />
            <SkyEffects />
          </>
        ) : (
          <>
            {/* 낮 조명 (VillageScene.tsx 와 같은 값) */}
            <hemisphereLight args={["#ffffff", "#dbe6f2", 2.0]} />
            <directionalLight position={[8, 16, 10]} intensity={1.1} />
          </>
        )}
        {GRID.map(({ kind, index, radius }, i) => {
          const col = i % 3;
          const row = Math.floor(i / 3);
          const scale = SHOWN_RADIUS / radius;
          return (
            // 볼의 꼭대기(끈 묶는 점)를 기준으로 놓으므로, 높이는 줄마다 조금 올려 가운데로 맞춥니다
            <group key={i} position={[(col - 1) * COLUMN_GAP, 1.55 - row * ROW_GAP, 0]} rotation={[0, rotation, 0]}>
              <mesh geometry={upgradedGeometry(kind, index)} material={upgradedMaterial()} scale={scale} />
            </group>
          );
        })}
      </Canvas>
    </div>
  );
}
