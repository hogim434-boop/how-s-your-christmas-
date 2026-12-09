// 편지지마다의 "생김새"입니다: 바탕, 글자 색, 줄 색, 고르기 버튼 모양.
// 바탕은 그림 파일 없이 CSS(색·반복 무늬)로만 칠합니다.
// 테두리·나뭇가지·뜨개 띠·리스 같은 "얹는 그림"은 PaperDecor.tsx에 있습니다.
// 편지지 이름(키) 목록과 옛 이름 ↔ 새 디자인 연결은 lib/letters/papers.ts에 있습니다. (12.3 교체, 12.8 tree·snow를 리스·가랜드로 교체)

import type { CSSProperties } from "react";
import { PREMIUM_PAPER_KEYS, type FreePaperKey, type PaperKey, type PremiumPaperKey } from "@/lib/letters/papers";
import { PREMIUM_LOOKS } from "./premium/papers";

export type PaperLook = {
  /** 편지지 바탕 (색 + 무늬) */
  background: CSSProperties;
  /** 편지지 안쪽 여백. 테두리·띠 장식을 피해 글이 들어갈 자리를 정합니다 */
  padding: string;
  /** 본문 글자 색 */
  ink: string;
  /** 제목·받는 사람·보낸 사람 글자 색 */
  accentInk: string;
  /** 글자 수 같은 작은 안내 글자 색 */
  muted: string;
  /** 아직 아무것도 안 썼을 때 보이는 안내 글자(placeholder) 색 */
  placeholder: string;
  /** 글줄 아래에 그어지는 줄의 색 */
  line: string;
  /** 봉투에 옅게 입히는 색 */
  swatch: string;
  /** 편지지 고르기 동그라미의 바탕 (작은 견본) */
  chip: CSSProperties;
  /** 고른 동그라미 위 체크 표시 색 (견본 위에서 잘 보이게) */
  chipInk: string;
  /** 편지함 목록의 한 줄 바탕. 진한 편지지도 글자가 잘 읽히도록 밝게 만든 색입니다 */
  tint: CSSProperties;
};

const FREE_PAPER_LOOK: Record<FreePaperKey, PaperLook> = {
  // 리본 리스 (12.8 미드나잇 골드에서 교체): 크림색 종이, 위 가운데 리본 리스 그림, 빨간 두 줄 테두리(PaperDecor)
  tree: {
    background: { backgroundColor: "#faf6ec" },
    padding: "80px 26px 22px", // 위쪽은 리스 그림(약 66px) 아래에서 글이 시작되도록
    ink: "#3a2a22",
    accentInk: "#a3262a",
    muted: "rgba(58,42,34,0.55)",
    placeholder: "rgba(58,42,34,0.3)",
    line: "rgba(160,40,40,0.15)",
    swatch: "#ecc9bf",
    // 고르기 동그라미: 초록 고리(리스) + 아래쪽 빨간 점(리본)
    chip: {
      background:
        "radial-gradient(circle at 50% 80%, #c0262b 0 2.5px, transparent 3px), radial-gradient(circle, transparent 0 5px, #2f6b3f 5.5px 8.5px, transparent 9px), #faf6ec",
    },
    chipInk: "#a3262a",
    tint: { backgroundColor: "#fbf1ec" },
  },
  // C. 보태니컬: 따뜻한 흰 종이, 오른쪽 위에 호랑가시나무 선 그림(PaperDecor)
  plain: {
    background: { backgroundColor: "#fbfaf5" },
    padding: "58px 20px 12px", // 위쪽은 오른쪽 위 나뭇가지 그림(70px) 아래에서 글이 시작되도록 넉넉히
    ink: "#23392f",
    accentInk: "#2f5444",
    muted: "rgba(35,57,47,0.55)",
    placeholder: "rgba(35,57,47,0.3)",
    line: "#dfe6dd",
    swatch: "#cfe0d3",
    chip: {
      background:
        "radial-gradient(circle at 64% 36%, #b3261e 0 2.5px, transparent 3px), radial-gradient(circle at 40% 60%, #2f5444 0 3.5px, transparent 4px), #fbfaf5",
    },
    chipInk: "#2f5444",
    tint: { backgroundColor: "#f3f6f1" },
  },
  // E. 노르딕 니트: 크림색 종이, 위아래에 빨강·초록 뜨개 무늬 띠(PaperDecor)
  knit: {
    background: { backgroundColor: "#fbf7f0" },
    padding: "60px 20px 44px",
    ink: "#3a2626",
    accentInk: "#b5172f",
    muted: "rgba(58,38,38,0.55)",
    placeholder: "rgba(58,38,38,0.3)",
    line: "#ecdcd6",
    swatch: "#e8b9bf",
    chip: { background: "radial-gradient(circle, #fbf7f0 0 1.3px, transparent 1.8px) 0 0 / 7px 7px, #b5172f" },
    chipInk: "#ffffff",
    tint: { backgroundColor: "#faf1ee" },
  },
  // 호랑가시 가랜드 (12.8 겨울 오로라에서 교체): 크림색 종이, 위쪽에 호랑가시 장식 줄 그림(PaperDecor)
  snow: {
    background: { backgroundColor: "#fdf9f2" },
    padding: "94px 26px 22px", // 위쪽은 가랜드 그림(약 93px) 아래에서 글이 시작되도록
    ink: "#2f2a24",
    accentInk: "#1f6a43",
    muted: "rgba(47,42,36,0.55)",
    placeholder: "rgba(47,42,36,0.3)",
    line: "rgba(40,100,60,0.15)",
    swatch: "#cfe3d3",
    // 고르기 동그라미: 위쪽 초록 띠(가랜드) + 빨간 열매 두 알
    chip: {
      background:
        // 띠는 위쪽 30%만: 가운데 체크 표시가 크림색 위에 오도록
        "radial-gradient(circle at 40% 30%, #c0262b 0 2px, transparent 2.5px), radial-gradient(circle at 60% 30%, #c0262b 0 2px, transparent 2.5px), linear-gradient(#1f6a43 0 30%, #fdf9f2 30%)",
    },
    chipInk: "#1f6a43",
    tint: { backgroundColor: "#f1f7f1" },
  },
  // G. 타탄 & 크래프트: 빨강 체크무늬 테두리, 안쪽은 갈색 크래프트지와 리본(PaperDecor)
  candy: {
    background: {
      backgroundColor: "#a51f24",
      backgroundImage:
        "repeating-linear-gradient(90deg, rgba(20,60,40,0.55) 0 22px, transparent 22px 30px, rgba(0,0,0,0.35) 30px 34px, transparent 34px 60px), repeating-linear-gradient(0deg, rgba(20,60,40,0.55) 0 22px, transparent 22px 30px, rgba(0,0,0,0.35) 30px 34px, transparent 34px 60px), repeating-linear-gradient(90deg, transparent 0 44px, rgba(240,200,90,0.7) 44px 46px, transparent 46px 60px)",
    },
    padding: "46px 26px 22px",
    ink: "#3a2414",
    accentInk: "#7d1418",
    muted: "rgba(58,36,20,0.6)",
    placeholder: "rgba(58,36,20,0.4)",
    line: "rgba(80,50,20,0.25)",
    swatch: "#e3b3a0",
    chip: {
      background:
        "repeating-linear-gradient(90deg, rgba(20,60,40,0.6) 0 4px, transparent 4px 7px), repeating-linear-gradient(0deg, rgba(20,60,40,0.6) 0 4px, transparent 4px 7px), #a51f24",
    },
    chipInk: "#ffffff",
    tint: { backgroundColor: "#f5ece0" },
  },
};

/**
 * 유료 편지지 20종의 생김새 (12.9). 그림·이펙트는 premium/ 폴더에, 여기서는 색만 정리합니다.
 * 💡 color-mix: 두 색을 섞는 CSS 기능입니다. 글자 색을 옅게 만들어 안내 글자·편지함 바탕에 씁니다
 */
function premiumLook(key: PremiumPaperKey): PaperLook {
  const look = PREMIUM_LOOKS[key];
  return {
    background: look.background,
    padding: look.padding,
    ink: look.ink,
    accentInk: look.accentInk,
    muted: `color-mix(in srgb, ${look.ink} 60%, transparent)`,
    placeholder: `color-mix(in srgb, ${look.ink} 38%, transparent)`,
    line: look.line,
    swatch: look.accentInk,
    // 고르기 동그라미: 편지지 바탕을 그대로 작게 보여 주고, 가운데에 그 편지지의 강조색 점
    chip: { ...look.background, backgroundSize: "auto", boxShadow: undefined },
    chipInk: look.ink,
    tint: { backgroundColor: `color-mix(in srgb, ${look.accentInk} 12%, #ffffff)` },
  };
}

export const PAPER_LOOK: Record<PaperKey, PaperLook> = {
  ...FREE_PAPER_LOOK,
  ...(Object.fromEntries(PREMIUM_PAPER_KEYS.map((key) => [key, premiumLook(key)])) as Record<PremiumPaperKey, PaperLook>),
};
