// 편지지 위에 얹는 장식 그림입니다. (12.3 편지지 디자인 교체: 시안 A·C·E·F·G)
// 바탕 색·무늬는 paperLook.ts에 있고, 여기는 "테두리·나뭇가지·뜨개 띠·리본"처럼 위치가 정해진 그림을 그립니다.
//
// 쓰는 법: 편지지 상자(position: relative)의 맨 앞에 <PaperDecor />를 넣고,
//          그 뒤의 글·입력칸에는 relative를 붙여 장식보다 위에 오게 합니다.
// 💡 모든 장식은 꾸밈용이라 aria-hidden(화면 읽기 도구가 건너뜀), pointer-events-none(눌러도 아래 입력칸이 눌림)입니다.
// 💡 그림 파일 없이 SVG(코드로 그리는 그림)만 써서, 편지지 크기가 바뀌어도 선명하고 용량이 늘지 않습니다.

import { useId } from "react";
import type { PaperKey } from "@/lib/letters/papers";

const LAYER = "pointer-events-none absolute select-none";

/** 편지지 종류에 맞는 장식 그림 */
export function PaperDecor({ paper }: { paper: PaperKey }) {
  switch (paper) {
    case "tree":
      return <GoldFrame />;
    case "plain":
      return <HollyBranch />;
    case "knit":
      return <KnitBands />;
    case "snow":
      return <AuroraGlass />;
    case "candy":
      return <KraftPanel />;
  }
}

// ── A. 미드나잇 골드: 금색 두 줄 테두리 ──
function GoldFrame() {
  return (
    <>
      <span aria-hidden="true" className={`${LAYER} inset-2.5 rounded-[12px] border border-[#c9a96a]`} />
      <span aria-hidden="true" className={`${LAYER} inset-[15px] rounded-[8px] border border-[#c9a96a]/45`} />
    </>
  );
}

// ── C. 보태니컬: 오른쪽 위 구석의 호랑가시나무 가지 (선 그림 + 빨간 열매) ──
// 읽기 창은 "○○에게" 줄 없이 바로 본문이 시작돼서, 가지가 첫 줄 글자를 가리지 않도록 작게(78×70px) 둡니다
// 선 굵기(strokeWidth)는 줄어든 크기에서도 또렷하게 보이도록 조금 굵게 잡았습니다
function HollyBranch() {
  return (
    <svg aria-hidden="true" className={`${LAYER} -right-0.5 -top-0.5 h-[70px] w-[78px] -scale-x-100`} viewBox="0 0 230 210">
      <g fill="none" stroke="#2f5444" strokeWidth="3.4" strokeLinecap="round">
        <path d="M10 20 C70 40 120 70 200 150" />
        <path d="M40 30 C38 10 60 4 72 10 C66 22 56 34 40 30 Z" />
        <path d="M78 48 C90 26 116 26 124 34 C112 48 96 54 78 48 Z" />
        <path d="M60 40 C46 58 52 80 62 86 C70 72 70 56 60 40 Z" />
        <path d="M110 76 C108 98 124 112 136 112 C138 96 128 84 110 76 Z" />
        <path d="M128 90 C150 76 172 82 178 92 C162 102 146 102 128 90 Z" />
        <path d="M150 116 C144 136 156 152 168 156 C172 140 166 126 150 116 Z" />
      </g>
      <g fill="#b3261e">
        <circle cx="96" cy="70" r="8" />
        <circle cx="108" cy="60" r="7" />
        <circle cx="110" cy="76" r="6.5" />
        <circle cx="160" cy="118" r="7" />
        <circle cx="171" cy="110" r="5.5" />
      </g>
    </svg>
  );
}

// ── E. 노르딕 니트: 위(빨강)·아래(초록) 뜨개 무늬 띠 ──
// 무늬 하나(눈꽃 모양 점 9개)를 SVG pattern으로 만들어 띠 전체에 반복해서 깝니다.
// 💡 useId: 한 화면에 이 편지지가 두 장 있어도 무늬 이름(id)이 겹치지 않게 고유한 이름을 만듭니다.
const KNIT_DOTS = [
  [18, 4], [14, 8], [22, 8], [10, 12], [18, 12], [26, 12], [14, 16], [22, 16], [18, 20],
] as const;

function KnitMotif({ id, y }: { id: string; y: number }) {
  return (
    <pattern id={id} width="40" height="28" patternUnits="userSpaceOnUse" x="0" y={y}>
      <g fill="#fbf7f0">
        {KNIT_DOTS.map(([x, dy]) => (
          <rect key={`${x}-${dy}`} x={x} y={dy} width="4" height="4" />
        ))}
      </g>
    </pattern>
  );
}

function KnitBands() {
  const id = useId().replace(/:/g, "");
  return (
    <>
      <svg aria-hidden="true" className={`${LAYER} inset-x-0 top-0 h-[46px] w-full`}>
        <defs>
          <KnitMotif id={`${id}-top`} y={4} />
          <pattern id={`${id}-zig`} width="16" height="8" patternUnits="userSpaceOnUse" y="34">
            <path d="M0 7 L8 1 L16 7" stroke="#1f5c46" strokeWidth="2.5" fill="none" />
          </pattern>
        </defs>
        <rect width="100%" height="32" fill="#b5172f" />
        <rect width="100%" height="32" fill={`url(#${id}-top)`} />
        <rect y="34" width="100%" height="8" fill={`url(#${id}-zig)`} />
        <rect y="43" width="100%" height="2" fill="#b5172f" />
      </svg>
      <svg aria-hidden="true" className={`${LAYER} inset-x-0 bottom-0 h-[34px] w-full`}>
        <defs>
          <KnitMotif id={`${id}-bot`} y={7} />
        </defs>
        <rect width="100%" height="2" fill="#b5172f" />
        <rect y="6" width="100%" height="28" fill="#1f5c46" />
        <rect y="6" width="100%" height="28" fill={`url(#${id}-bot)`} />
      </svg>
    </>
  );
}

// ── F. 겨울 오로라: 반투명 흰 카드 + 반짝이 ──
// 💡 뒤를 흐리게 하는 효과(backdrop-filter)는 쓰지 않습니다. 바탕이 이미 부드럽게 번진 색이라 차이가 거의 없고,
//    뒤에서 3D 마을이 돌아갈 때 화면을 무겁게 할 수 있어서입니다.
function AuroraGlass() {
  return (
    <>
      <span
        aria-hidden="true"
        className={`${LAYER} inset-2.5 rounded-[16px] border border-white/90 bg-white/55 shadow-[0_12px_30px_rgba(90,90,160,0.14)]`}
      />
      <svg aria-hidden="true" className={`${LAYER} right-5 top-4 size-6`} viewBox="0 0 24 24">
        <path d="M12 0 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3 l9 -3 Z" fill="#ffffff" />
      </svg>
      <svg aria-hidden="true" className={`${LAYER} bottom-3.5 left-4 size-3.5`} viewBox="0 0 24 24">
        <path d="M12 0 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3 l9 -3 Z" fill="#ffffff" />
      </svg>
    </>
  );
}

// ── G. 타탄 & 크래프트: 체크무늬 테두리 안쪽의 갈색 크래프트지 + 위쪽 가운데 리본 ──
function KraftPanel() {
  return (
    <>
      <span
        aria-hidden="true"
        className={`${LAYER} inset-3 rounded-[10px] shadow-[0_3px_10px_rgba(0,0,0,0.35)]`}
        style={{
          backgroundColor: "#c9a477",
          // 종이 섬유 결: 아주 옅은 사선 두 겹
          backgroundImage:
            "repeating-linear-gradient(12deg, rgba(90,60,30,0.07) 0 1px, transparent 1px 5px), repeating-linear-gradient(-20deg, rgba(255,255,255,0.06) 0 1px, transparent 1px 7px)",
        }}
      />
      <svg aria-hidden="true" className={`${LAYER} left-1/2 top-0 h-[46px] w-[80px] -translate-x-1/2`} viewBox="0 0 120 70">
        <g fill="none" stroke="#efe2c4" strokeWidth="4" strokeLinecap="round">
          <path d="M0 22 H120" />
          <path d="M60 22 C40 2 22 8 28 22 C34 34 52 28 60 22 Z" />
          <path d="M60 22 C80 2 98 8 92 22 C86 34 68 28 60 22 Z" />
          <path d="M60 22 C52 40 46 52 40 66" />
          <path d="M60 22 C68 40 76 52 84 64" />
        </g>
        <circle cx="60" cy="22" r="6" fill="#efe2c4" />
      </svg>
    </>
  );
}
