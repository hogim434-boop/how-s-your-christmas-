"use client";

// 장식을 "칸"으로 늘어놓고 하나를 고르게 하는 부품입니다. (Task 027-6)
// 장식 달기 창(종류 6칸)과 무늬 고르기 창(선택지 2~3칸)이 함께 씁니다.
//
// 💡 그림은 마을과 "같은 3D 모양"을 작은 화면 하나에 그립니다. 그래서 고른 것과 트리에 달리는 것이 똑같습니다.
// ⚡ 무거워지지 않게: 3D 화면은 창이 열려 있을 때만 있고, 가만히 있을 때는 다시 그리지 않습니다(frameloop="demand").
//    칸이 여러 개여도 3D 화면은 하나입니다.

import { useLayoutEffect, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { OrnamentKind } from "@/lib/decor/ornamentKinds";
import { UI_COLORS } from "@/lib/village/theme";
import { STAGE_SCALE, stagedGeometry, stagedKey, upgradedMaterial, type OrnamentStage } from "../upgradedOrnaments";

export type OrnamentTile = {
  id: string;
  kind: OrnamentKind;
  /** 그릴 단계 (1~4) */
  stage: number;
  /** 2·3·4단계에서 고른 무늬 번호 */
  picks: readonly [number, number, number];
  /** 색 (#rrggbb) */
  color: string;
  /** 칸 아래에 적는 이름 */
  label: string;
};

/** 칸 위쪽 여백과 아래 이름 줄의 높이(픽셀) */
const TOP = 12;
const LABEL = 30;

/** 장식 한 개. 끈을 묶는 꼭대기가 원점이고 아래로 늘어집니다 */
function TileOrnament({ tile, position, scale }: { tile: OrnamentTile; position: [number, number, number]; scale: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  const stage = Math.min(4, Math.max(1, tile.stage)) as OrnamentStage;
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const s = STAGE_SCALE[stage] * scale;
    mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(s, s, s));
    // 색은 모양이 아니라 "장식별 색 칸"에 넣습니다 (마을과 같은 방식)
    mesh.setColorAt(0, new THREE.Color(tile.color));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    // 가만히 있을 때는 그리지 않으므로, 값이 바뀌면 "한 번 다시 그려 주세요"라고 알립니다
    invalidate();
  }, [stage, scale, tile.color, invalidate]);
  return (
    <group position={position}>
      <instancedMesh ref={ref} args={[stagedGeometry(tile.kind, stage, tile.picks), upgradedMaterial(), 1]} frustumCulled={false} />
    </group>
  );
}

/** 칸마다 장식을 제자리에 놓습니다. 화면 크기(size)에서 칸의 가운데를 계산합니다 */
function TileScene({ tiles, columns, tileHeight, fit }: { tiles: readonly (OrnamentTile | null)[]; columns: number; tileHeight: number; fit: number }) {
  const size = useThree((state) => state.size);
  const tileWidth = size.width / columns;
  // 3D 길이 1이 몇 픽셀인지: 장식(높이 fit)이 칸의 그림 자리에 들어가게 맞춥니다. 칸이 좁으면 너비에도 맞춥니다
  const unit = Math.min((tileHeight - TOP - LABEL) / fit, (tileWidth - 16) / 1.25);
  return (
    <>
      {/* 낮 조명 (VillageScene.tsx 와 같은 값) */}
      <hemisphereLight args={["#ffffff", "#dbe6f2", 2.0]} />
      <directionalLight position={[8, 16, 10]} intensity={1.1} />
      {tiles.map((tile, i) =>
        tile === null ? null : (
        <TileOrnament
          // 모양이 바뀌면 새로 만듭니다
          key={`${tile.id}:${stagedKey(tile.kind, Math.min(4, Math.max(1, tile.stage)) as OrnamentStage, tile.picks)}`}
          tile={tile}
          scale={unit}
          position={[((i % columns) + 0.5) * tileWidth - size.width / 2, size.height / 2 - Math.floor(i / columns) * tileHeight - TOP, 0]}
        />
        ),
      )}
    </>
  );
}

interface OrnamentTilesProps {
  /** 칸 목록. null은 빈칸입니다 (줄마다 칸 수가 다를 때 자리를 맞추는 데 씁니다) */
  tiles: readonly (OrnamentTile | null)[];
  /** 한 줄에 놓는 칸 수 */
  columns: number;
  /** 칸 하나의 높이(픽셀) */
  tileHeight: number;
  /** 장식의 대략적인 키(3D 길이). 클수록 장식이 작게 그려집니다 */
  fit?: number;
  /** 지금 고른 칸의 id들 (테두리로 표시) */
  selected: readonly string[];
  onSelect: (id: string) => void;
}

export function OrnamentTiles({ tiles, columns, tileHeight, fit = 1.9, selected, onSelect }: OrnamentTilesProps) {
  const rows = Math.ceil(tiles.length / columns);
  return (
    <div className="relative" style={{ height: rows * tileHeight }}>
      {/* 누르는 칸 (HTML 버튼). 화면 읽기 도구는 이름으로 읽습니다 */}
      <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {tiles.map((tile, i) => {
          if (tile === null) return <span key={`empty-${i}`} aria-hidden="true" />;
          const on = selected.includes(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              aria-pressed={on}
              aria-label={tile.label}
              onClick={() => onSelect(tile.id)}
              className="p-1 transition active:scale-[0.97]"
              style={{ height: tileHeight }}
            >
              <span
                className="flex h-full w-full items-end justify-center rounded-2xl border-2 px-1 pb-1.5 text-center text-xs font-semibold leading-tight"
                style={{
                  // 장식이 걸리는 트리 잎과 비슷한 짙은 초록 바탕: 어떤 색 장식도 잘 보입니다
                  backgroundColor: "#1f4d35",
                  borderColor: on ? UI_COLORS.accent : "transparent",
                  color: "#ffffff",
                  boxShadow: on ? `0 0 0 2px ${UI_COLORS.accent}33` : undefined,
                }}
              >
                {tile.label}
              </span>
            </button>
          );
        })}
      </div>
      {/* 3D 그림: 버튼 위에 겹치되, 누르기는 아래 버튼이 받습니다 */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {/* 💡 3D 화면은 스스로 "누르기를 받겠다"고 설정하므로, 받지 않게 직접 꺼 줍니다 (안 그러면 아래 버튼이 눌리지 않음) */}
        <Canvas style={{ pointerEvents: "none" }} orthographic frameloop="demand" dpr={[1, 2]} camera={{ zoom: 1, position: [0, 0, 500], near: 1, far: 2000 }} gl={{ alpha: true, antialias: true }}>
          <TileScene tiles={tiles} columns={columns} tileHeight={tileHeight} fit={fit} />
        </Canvas>
      </div>
    </div>
  );
}
