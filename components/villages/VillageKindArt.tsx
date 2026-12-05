// 마을 만들기 카드 위쪽의 작은 그림입니다. (12.5 시안 C2 「밤 마을 가로 배치」)
//
//   친구와: 별 달린 트리 양옆으로 불 켜진 집 4채
//   연인과: 집 2채 사이에 하트
//
// 💡 그림 파일 대신 SVG(선과 도형을 글자처럼 적은 그림)로 그려서, 따로 내려받을 파일이 없고 어떤 화면 크기에서도 선명합니다.
// 💡 aria-hidden: 꾸밈 그림이라 화면 읽기 도구는 건너뛰고, 카드 이름(친구와·연인과)만 읽습니다.

import type { VillageKind } from "@/types/domain";

/** 그림에 쓰는 색 */
const ART = {
  sky: "#2a3466",
  house: "#3a4682",
  window: "#ffd36b",
  star: "#f2b632",
  tree: "#3f8a5a",
  trunk: "#8a5a3c",
  heart: "#e8546b",
  /** 바닥의 눈 */
  snow: "#eef1fa",
  starDot: "rgba(255,255,255,0.6)",
} as const;

/** 집 한 채: (x, y) 위치에 너비 w로 그립니다. 창문은 가운데 노란 네모 */
function House({ x, y, w }: { x: number; y: number; w: number }) {
  const roof = w * 0.4; // 지붕 높이
  const h = w * 1.22; // 전체 높이 (바닥 눈 속으로 살짝 묻혀 땅에 서 있게 보입니다)
  const win = w * 0.3; // 창문 크기
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M0 ${roof} L${w / 2} 0 L${w} ${roof} V${h} H0 Z`} fill={ART.house} />
      <rect x={(w - win) / 2} y={roof + w * 0.12} width={win} height={win} rx={2} fill={ART.window} />
    </g>
  );
}

/** 하늘의 작은 별 점 4개 (카드마다 자리만 다르게) */
function StarDots({ dots }: { dots: [number, number][] }) {
  return (
    <>
      {dots.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={i % 2 ? 1 : 1.3} fill={ART.starDot} />
      ))}
    </>
  );
}

export function VillageKindArt({ kind }: { kind: VillageKind }) {
  return (
    <svg viewBox="0 0 170 168" preserveAspectRatio="xMidYMax slice" className="block h-full w-full" aria-hidden="true">
      <rect width="170" height="168" fill={ART.sky} />
      {kind === "friends" ? (
        <>
          <StarDots dots={[[22, 22], [140, 16], [150, 54], [30, 64]]} />
          {/* 트리: 꼭대기 별 + 위아래 두 겹 + 줄기 */}
          <circle cx="85" cy="34" r="4" fill={ART.star} />
          <path d="M85 39 L69 70 H101 Z M85 55 L63 98 H107 Z" fill={ART.tree} />
          <rect x="82" y="98" width="6" height="10" fill={ART.trunk} />
          {/* 앞쪽 큰 집 2채 + 뒤쪽 작은 집 2채 */}
          <House x={10} y={102} w={28} />
          <House x={40} y={112} w={22} />
          <House x={108} y={112} w={22} />
          <House x={132} y={102} w={28} />
        </>
      ) : (
        <>
          <StarDots dots={[[24, 26], [146, 20], [136, 60], [34, 70]]} />
          <path d="M85 80 c-4-4-15-10-15-19 a7.5 7.5 0 0 1 15-3 a7.5 7.5 0 0 1 15 3 c0 9-11 15-15 19 Z" fill={ART.heart} />
          <House x={22} y={94} w={40} />
          <House x={108} y={94} w={40} />
        </>
      )}
      {/* 바닥의 눈: 아래 흰 글자 칸과 이어져 보이게 */}
      <rect x="0" y="136" width="170" height="32" fill={ART.snow} />
    </svg>
  );
}
