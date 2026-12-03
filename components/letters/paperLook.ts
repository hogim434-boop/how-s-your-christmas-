// 편지지마다의 "생김새"입니다: 바탕, 글자 색, 줄 색, 고르기 버튼 모양.
// 그림 파일을 쓰지 않고 CSS(색 번짐·반복 무늬)로만 그려서 용량이 늘지 않습니다.
// 테두리·나뭇가지·뜨개 띠 같은 "얹는 그림"은 PaperDecor.tsx에 있습니다.
// 편지지 이름(키) 목록과 옛 이름 ↔ 새 디자인 연결은 lib/letters/papers.ts에 있습니다. (12.3 시안 A·C·E·F·G로 교체)

import type { CSSProperties } from "react";
import type { PaperKey } from "@/lib/letters/papers";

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

export const PAPER_LOOK: Record<PaperKey, PaperLook> = {
  // A. 미드나잇 골드: 짙은 상록색 바탕에 금빛 별 점, 금색 두 줄 테두리(PaperDecor)
  tree: {
    background: {
      backgroundColor: "#11382b",
      backgroundImage:
        "radial-gradient(circle, rgba(214,184,120,0.35) 0 1px, transparent 1.5px), radial-gradient(circle, rgba(214,184,120,0.22) 0 1px, transparent 1.5px), radial-gradient(ellipse at 50% 0%, #1b5440 0%, transparent 70%)",
      backgroundSize: "46px 46px, 73px 73px, 100% 100%",
      backgroundPosition: "9px 7px, 30px 41px, 0 0",
    },
    padding: "26px 26px 20px",
    ink: "#f3ead7",
    accentInk: "#e6cf9c",
    muted: "rgba(243,234,215,0.6)",
    placeholder: "rgba(243,234,215,0.35)",
    line: "rgba(201,169,106,0.3)",
    swatch: "#2f6b52",
    chip: { background: "radial-gradient(circle, #d6b878 0 3px, transparent 3.5px), #11382b" },
    chipInk: "#d6b878",
    tint: { backgroundColor: "#f4efe2" },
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
  // F. 겨울 오로라: 분홍·하늘·민트·살구가 번지는 바탕 + 반투명 흰 카드(PaperDecor)
  snow: {
    background: {
      backgroundColor: "#eef1fb",
      backgroundImage:
        "radial-gradient(circle at 12% 10%, #ffc9d9 0%, transparent 42%), radial-gradient(circle at 92% 22%, #b9cdff 0%, transparent 45%), radial-gradient(circle at 80% 92%, #c6f0de 0%, transparent 45%), radial-gradient(circle at 8% 85%, #ffe7c2 0%, transparent 40%)",
    },
    padding: "24px 26px 18px",
    ink: "#26233d",
    accentInk: "#4b3f8f",
    muted: "rgba(38,35,61,0.55)",
    placeholder: "rgba(38,35,61,0.3)",
    line: "rgba(75,63,143,0.14)",
    swatch: "#c9d3fb",
    chip: { background: "linear-gradient(135deg, #ffc9d9, #b9cdff 55%, #c6f0de)" },
    chipInk: "#4b3f8f",
    tint: { backgroundImage: "linear-gradient(100deg, #fdeef3, #eef2ff 60%, #eefaf4)" },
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
