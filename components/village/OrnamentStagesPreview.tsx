"use client";

// 개발용 시안 화면: 주민이 직접 다는 장식 6종이 1~4단계로 어떻게 바뀌는지, 단계마다 고를 수 있는 모양까지 한 장에 보여 줍니다. (11.30)
// 색은 주민이 9가지(캐릭터 옷 색에서 크림색 제외) 가운데 자유롭게 고릅니다. 단계가 오를 때 고르는 것은 무늬·모양뿐입니다. (맨 아래 줄: 같은 모양에 색만 바꾼 모습)
// 주소: /dev/ornament-stages
//  단계마다 앞 단계 모양에 무언가가 "더해지고", 크기도 조금씩 커집니다. 2~4단계는 두 가지(쿠키 옷은 세 가지) 가운데 하나를 고릅니다.
//  - 1단계 달기: 무늬 없는 한 가지 색의 소박한 모양
//  - 2단계 화려하게: 무늬·줄무늬·아이싱
//  - 3단계 꾸미기 추가: 리본·솔가지·옷·보석
//  - 4단계 완성: 금색 장식 + 반짝임 (가짜 빛: 빛 번짐 그림과 빛살 그림만 겹칩니다)
// 마을에서 쓰는 것과 같은 모양·재질·낮 조명 값을 씁니다. 배경은 장식이 걸리는 트리 잎과 비슷한 짙은 초록입니다.

import { useLayoutEffect, useMemo, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { ORNAMENT_COLORS, type OrnamentColorKey as ColorKey } from "@/lib/decor/ornamentColors";
import { softDot } from "./particles";
import {
  STAGE_OPTIONS,
  STAGE_SCALE,
  TINTED_PART,
  stagedGeometry,
  upgradedMaterial,
  type OrnamentStage,
  type StageChoices,
  type StagedKind,
} from "./upgradedOrnaments";

/** 줄마다 예시로 입혀 본 색 (실제로는 주민이 9가지 가운데 고릅니다) */
const ROWS: { kind: StagedKind; name: string; first: string; color: ColorKey }[] = [
  { kind: "bauble", name: "방울", first: "단색", color: "red" },
  { kind: "yellow_bell", name: "종", first: "가는 띠 한 줄", color: "green" },
  { kind: "stocking", name: "양말", first: "단색 양말", color: "red" },
  { kind: "candy_cane", name: "지팡이 사탕", first: "한 자루", color: "red" },
  { kind: "snowflake", name: "눈송이", first: "가지 여섯 개", color: "sky" },
  { kind: "cookie", name: "쿠키", first: "단추 하나", color: "green" },
];
const COLOR_NAMES: Record<ColorKey, string> = {
  red: "빨강",
  pink: "분홍",
  yellow: "노랑",
  green: "초록",
  sky: "하늘",
  navy: "남색",
  purple: "보라",
  brown: "갈색",
  black: "검정",
};
const hexOf = (key: ColorKey) => ORNAMENT_COLORS.find((c) => c.key === key)!.hex;
/** 맨 아래 "색 9가지" 줄의 높이와, 색마다 보여 줄 모양 (방울 3단계와 2단계를 번갈아) */
const PALETTE_HEIGHT = 250;

/**
 * 가로 칸 7개: 1단계 한 칸 + 2·3·4단계의 선택지 두 칸씩.
 * 3·4단계 그림은 앞 단계에서도 같은 쪽(왼쪽끼리, 오른쪽끼리)을 골랐을 때의 모습입니다.
 */
const COLUMNS: { stage: OrnamentStage; pick: 0 | 1 }[] = [
  { stage: 1, pick: 0 },
  { stage: 2, pick: 0 },
  { stage: 2, pick: 1 },
  { stage: 3, pick: 0 },
  { stage: 3, pick: 1 },
  { stage: 4, pick: 0 },
  { stage: 4, pick: 1 },
];
/** 위쪽 머리글: 단계 이름과 차지하는 칸 수 */
const HEADERS: { title: string; note: string; span: number }[] = [
  { title: "1단계 · 달기", note: "종류 고르기", span: 1 },
  { title: "2단계 · 화려하게", note: "둘 중 하나 고르기", span: 2 },
  { title: "3단계 · 꾸미기 추가", note: "둘 중 하나 고르기", span: 2 },
  { title: "4단계 · 완성", note: "둘 중 하나 고르기", span: 2 },
];

/** 이 칸에 그릴 모양의 선택 값과 설명 글 */
function cellOf(kind: StagedKind, stage: OrnamentStage, pick: 0 | 1, first: string): { choices: StageChoices; label: string } {
  if (stage === 1) return { choices: [0, 0, 0], label: first };
  const options = STAGE_OPTIONS[kind];
  // 쿠키 옷은 세 가지라서, 오른쪽 4단계 칸에는 세 번째 옷(겨울옷)을 입혀 세 벌을 모두 보여 줍니다
  const third = kind === "cookie" && stage === 4 && pick === 1 ? 2 : pick;
  const choices: StageChoices = [pick, third, pick];
  if (stage === 2) return { choices, label: options[0][pick] };
  if (stage === 3) return { choices, label: options[1][pick] };
  return { choices, label: third === 2 ? `${options[2][pick]} (${options[1][2]})` : options[2][pick] };
}

/** 한 칸의 크기(픽셀)와, 3D 길이 1이 몇 픽셀인지 */
const CELL = { width: 186, height: 262 };
const ZOOM = 104;
const LABEL_WIDTH = 104;
const HEADER_HEIGHT = 64;

/** 십자 모양 빛살 그림 (✦). 한 번만 만들어 둡니다 */
let glintTexture: THREE.CanvasTexture | null = null;
function glint() {
  if (glintTexture) return glintTexture;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;
  for (const [sx, sy] of [
    [1, 0.08],
    [0.08, 1],
  ]) {
    ctx.save();
    ctx.translate(c, c);
    ctx.scale(sx, sy);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.3, "rgba(255,255,255,0.6)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, c, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  glintTexture = new THREE.CanvasTexture(canvas);
  return glintTexture;
}

/** 4단계의 반짝임: 장식 뒤의 따뜻한 빛 번짐 + 둘레의 빛살 네 개 (장식 가운데 기준 좌표) */
const GLINTS = [
  { x: -0.5, y: 0.34, size: 0.5 },
  { x: 0.52, y: 0.12, size: 0.36 },
  { x: -0.4, y: -0.42, size: 0.3 },
  { x: 0.4, y: -0.5, size: 0.44 },
];
function Sparkle({ centerY }: { centerY: number }) {
  const [halo, star] = useMemo(() => [softDot(), glint()], []);
  return (
    <group position={[0, centerY, 0]}>
      <sprite position={[0, 0, -0.6]} scale={[1.75, 1.75, 1]}>
        <spriteMaterial map={halo} color="#ffd98a" opacity={0.42} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      {GLINTS.map((g, i) => (
        <sprite key={i} position={[g.x, g.y, 0.8]} scale={[g.size, g.size, 1]}>
          <spriteMaterial map={star} color="#fff3c4" transparent depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
    </group>
  );
}

/**
 * 장식 한 개. 끈을 묶는 꼭대기가 원점이고 아래로 늘어집니다.
 * 색은 모양에 들어 있지 않고, "묶어 그리기(InstancedMesh)"의 장식별 색 칸에 넣습니다. 마을에서도 같은 방식으로 그립니다.
 */
function StagedOrnament({ kind, stage, choices, color }: { kind: StagedKind; stage: OrnamentStage; choices: StageChoices; color: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    // 단계가 오를수록 조금씩 커집니다
    const s = STAGE_SCALE[stage];
    mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(s, s, s));
    mesh.setColorAt(0, new THREE.Color(color));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [stage, color]);
  return (
    <>
      <instancedMesh ref={ref} args={[stagedGeometry(kind, stage, choices), upgradedMaterial(), 1]} frustumCulled={false} />
      {stage === 4 && <Sparkle centerY={-0.65} />}
    </>
  );
}

export default function OrnamentStagesPreview() {
  const width = CELL.width * COLUMNS.length;
  const gridHeight = CELL.height * ROWS.length;
  const height = gridHeight + PALETTE_HEIGHT;
  const swatch = width / ORNAMENT_COLORS.length;
  return (
    <div className="min-h-dvh w-fit bg-[#143524] p-6 font-sans text-white">
      <h1 className="text-xl font-bold">오너먼트 단계별 업그레이드 시안</h1>
      <p className="mt-1 text-sm text-white/70">
        편지를 쓸수록 내 장식이 1단계에서 4단계까지 바뀝니다. 2~4단계는 단계가 오를 때 무늬·모양을 하나 고르고, 색은 9가지 가운데 자유롭게
        고릅니다 (11.30 시안)
      </p>
      <div className="mt-4 flex">
        {/* 왼쪽: 장식 이름 */}
        <div style={{ width: LABEL_WIDTH, paddingTop: HEADER_HEIGHT }}>
          {ROWS.map((row) => (
            <div key={row.kind} className="flex flex-col justify-center" style={{ height: CELL.height }}>
              <span className="text-[15px] font-bold">{row.name}</span>
              <span className="mt-1 text-[11px] leading-tight text-white/55">
                색이 바뀌는 곳
                <br />
                {TINTED_PART[row.kind]}
              </span>
            </div>
          ))}
        </div>
        <div>
          {/* 위: 단계 이름 */}
          <div className="flex" style={{ height: HEADER_HEIGHT }}>
            {HEADERS.map((header) => (
              <div key={header.title} className="flex flex-col items-center justify-center" style={{ width: CELL.width * header.span }}>
                <span className="text-[15px] font-bold">{header.title}</span>
                <span className="text-xs text-white/60">{header.note}</span>
              </div>
            ))}
          </div>
          <div className="relative overflow-hidden rounded-2xl bg-[#1f4d35]" style={{ width, height }}>
            <Canvas orthographic dpr={2} camera={{ zoom: ZOOM, position: [0, 0, 20], near: 0.1, far: 100 }} gl={{ preserveDrawingBuffer: true }}>
              {/* 낮 조명 (VillageScene.tsx 와 같은 값) */}
              <hemisphereLight args={["#ffffff", "#dbe6f2", 2.0]} />
              <directionalLight position={[8, 16, 10]} intensity={1.1} />
              {ROWS.map((row, r) =>
                COLUMNS.map((column, c) => (
                  <group
                    key={`${row.kind}-${c}`}
                    // 칸의 가운데 위쪽에 꼭대기(끈 묶는 점)를 둡니다
                    position={[((c + 0.5) * CELL.width - width / 2) / ZOOM, (height / 2 - r * CELL.height - 34) / ZOOM, 0]}
                  >
                    <StagedOrnament
                      kind={row.kind}
                      stage={column.stage}
                      choices={cellOf(row.kind, column.stage, column.pick, row.first).choices}
                      color={hexOf(row.color)}
                    />
                  </group>
                )),
              )}
              {/* 맨 아래: 같은 모양에 색만 바꾼 모습 (색 9가지) */}
              {ORNAMENT_COLORS.map((c, i) => (
                <group key={c.key} position={[((i + 0.5) * swatch - width / 2) / ZOOM, (height / 2 - gridHeight - 62) / ZOOM, 0]}>
                  <StagedOrnament kind="bauble" stage={3} choices={[0, i % 2, 0]} color={c.hex} />
                </group>
              ))}
            </Canvas>
            {/* 칸마다 아래에 설명 한 줄과 칸 나눔 선 (단계가 바뀌는 곳은 선을 진하게) */}
            <div className="pointer-events-none absolute inset-x-0 top-0 grid" style={{ gridTemplateColumns: `repeat(${COLUMNS.length}, ${CELL.width}px)` }}>
              {ROWS.flatMap((row) =>
                COLUMNS.map((column, c) => {
                  const stageEnds = COLUMNS[c + 1]?.stage !== column.stage;
                  return (
                    <div
                      key={`${row.kind}-${c}`}
                      className={`flex items-end justify-center border-b border-r border-b-white/10 pb-2 text-center text-xs font-medium text-white/85 ${stageEnds ? "border-r-white/30" : "border-r-white/5"}`}
                      style={{ height: CELL.height }}
                    >
                      {cellOf(row.kind, column.stage, column.pick, row.first).label}
                    </div>
                  );
                }),
              )}
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col justify-between" style={{ height: PALETTE_HEIGHT }}>
              <p className="px-4 pt-3 text-[13px] font-bold">색은 9가지 가운데 자유롭게 고릅니다 (같은 모양에 색만 바꾼 모습)</p>
              <div className="flex pb-2">
                {ORNAMENT_COLORS.map((c) => (
                  <span key={c.key} className="text-center text-xs font-medium text-white/85" style={{ width: swatch }}>
                    {COLOR_NAMES[c.key]}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-white/60">
            3·4단계 그림은 앞 단계에서도 같은 쪽(왼쪽끼리, 오른쪽끼리)을 골랐을 때의 모습입니다. 실제로는 단계마다 따로 고를 수 있어 조합이 더 많습니다.
            방울은 단계마다 무늬가 통째로 바뀝니다. 쿠키의 옷은 세 가지(산타 옷·소녀 옷·겨울옷)입니다. 색은 모양과 따로 저장되어, 색이 달라도 같은 모양
            하나를 함께 씁니다(가볍게 만들기 위한 구조).
          </p>
        </div>
      </div>
    </div>
  );
}
