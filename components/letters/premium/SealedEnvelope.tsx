"use client";

// 유료 편지지 전용 봉투 + 실링 왁스 (12.11)
//
// 유료 편지지로 온 편지를 처음 열 때, 무료 편지지의 기본 봉투 대신 이 봉투가 나옵니다.
//  1) 편지지마다 색·안감·가장자리 꾸밈이 다른 봉투가 둥실 떠 있고, 뚜껑 끝에 그 편지지 문양의 왁스 도장이 붙어 있습니다
//  2) 누르면 왁스가 꾹 눌렸다가 두 조각으로 쪼개지며 떨어집니다
//  3) 뚜껑이 젖혀지면서 안감이 보이고, 편지지가 위로 올라온 뒤 onOpened를 불러 편지지 화면으로 넘어갑니다
//
// 💡 움직임은 transform(위치·회전)과 opacity(투명도)만 바꿔서 가볍습니다.
// 💡 봉투·왁스는 그림 파일 없이 CSS와 SVG(코드로 그리는 그림)로만 만들었습니다.
// 💡 확인용 화면: /dev/envelope-seal (20종을 한꺼번에 열어 볼 수 있습니다)

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PREMIUM_PAPER_KEYS, type PremiumPaperKey } from "@/lib/letters/papers";
import { PREMIUM_LOOKS } from "./papers";

/** 봉투 크기(px). 화면이 좁으면 통째로 줄여서 그립니다 */
const W = 300;
const H = 196;
/** 뚜껑(세모)의 높이 */
const FLAP_H = 120;
/** 왁스 도장 지름 */
const SEAL = 74;
/** 뚜껑이 젖혀지고 편지지가 올라올 자리(봉투 위 여백) */
const TOP_ROOM = 150;
/** 안내 문구까지 포함한 전체 높이 */
const TOTAL_H = TOP_ROOM + H + 48;

/** 왁스 색 3단계: 밝은 곳 · 가운데 · 어두운 곳 */
type Wax = [light: string, mid: string, dark: string];
/** 봉투 가장자리 꾸밈: 금박 선 · 에어메일 줄무늬 · 노끈 · 리본 */
type Trim =
  | { kind: "foil"; color: string }
  | { kind: "airmail"; colors: [string, string] }
  | { kind: "twine" }
  | { kind: "ribbon"; color: string };

type EnvelopeStyle = {
  /** 봉투 종이 색 (기본 · 밝은 면 · 어두운 면) */
  env: string;
  envLight: string;
  envDark: string;
  /** 뚜껑 안쪽에 붙은 무늬 종이(안감) */
  liner: string;
  wax: Wax;
  /** 도장에 새겨진 문양. 같은 모양을 색만 바꿔 세 번 그려서 눌린 입체감을 냅니다 */
  emblem: (color: string) => ReactNode;
  trim: Trim;
};

// ── 도장 문양 (0~100 칸 안에 그립니다. 가운데는 50,50) ──
const starPoints = (cx: number, cy: number, outer: number, inner: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");

const E = {
  moon: (c: string) => (
    <>
      <path d="M57 30 A21 21 0 1 0 68 64 A16 16 0 1 1 57 30 Z" fill={c} />
      <polygon points={starPoints(63, 44, 6, 2.6)} fill={c} />
    </>
  ),
  wreath: (c: string) => (
    <>
      <circle cx="50" cy="47" r="14" fill="none" stroke={c} strokeWidth="6" strokeDasharray="4.6 2" />
      <path d="M50 61 l-8 -5 v10z M50 61 l8 -5 v10z" fill={c} />
      <path d="M48.5 62 l-4 10 M51.5 62 l4 10" stroke={c} strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  flame: (c: string) => (
    <path
      d="M50 25 C60 38 67 47 63 60 C61 69 55 74 50 74 C42 74 36 68 37 59 C38 51 44 48 45 39 C49 45 50 50 50 54 C55 48 55 37 50 25Z"
      fill={c}
    />
  ),
  candy: (c: string) => (
    <path d="M45 73 V44 a8.5 8.5 0 0 1 17 0 v4" fill="none" stroke={c} strokeWidth="7" strokeLinecap="round" />
  ),
  poinsettia: (c: string) => (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <ellipse key={i} cx="50" cy="35" rx="5.6" ry="12" transform={`rotate(${i * 72} 50 50)`} fill={c} />
      ))}
      <circle cx="50" cy="50" r="4.2" fill={c} />
    </>
  ),
  snowflake: (c: string) => (
    <g stroke={c} strokeWidth="3" strokeLinecap="round" fill="none">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d="M50 50 V27 M50 35 l-6 -5 M50 35 l6 -5" transform={`rotate(${i * 60} 50 50)`} />
      ))}
    </g>
  ),
  tree: (c: string) => (
    <>
      <polygon points={starPoints(50, 26, 5.5, 2.4)} fill={c} />
      <path d="M50 31 L62 47 H56 L66 61 H54 V71 H46 V61 H34 L44 47 H38 Z" fill={c} />
    </>
  ),
  globe: (c: string) => (
    <>
      <circle cx="50" cy="45" r="17" fill="none" stroke={c} strokeWidth="3.4" />
      <path d="M44 53 V46 L50 40.5 L56 46 V53 Z" fill={c} />
      <path d="M37 66 H63 L60 73 H40 Z" fill={c} />
    </>
  ),
  gingerman: (c: string) => (
    <>
      <circle cx="50" cy="33" r="7" fill={c} />
      <path
        d="M50 41 C44 41 42 43 36 45 C33 46 33 51 36 51 L43 50 L39 66 C38 70 43 71 45 68 L50 59 L55 68 C57 71 62 70 61 66 L57 50 L64 51 C67 51 67 46 64 45 C58 43 56 41 50 41Z"
        fill={c}
      />
    </>
  ),
  snowman: (c: string) => (
    <>
      <circle cx="50" cy="61" r="12" fill={c} />
      <circle cx="50" cy="42" r="8.5" fill={c} />
      <path d="M40 33 H60 V36 H40 Z M44.5 22 H55.5 V33 H44.5 Z" fill={c} />
    </>
  ),
  reindeer: (c: string) => (
    <>
      <ellipse cx="50" cy="57" rx="10" ry="13" fill={c} />
      <ellipse cx="38" cy="49" rx="5.5" ry="2.6" transform="rotate(-25 38 49)" fill={c} />
      <ellipse cx="62" cy="49" rx="5.5" ry="2.6" transform="rotate(25 62 49)" fill={c} />
      <path
        d="M45 46 C41 39 39 34 40 27 M41 37 L34 34 M41.5 31 L36 26 M55 46 C59 39 61 34 60 27 M59 37 L66 34 M58.5 31 L64 26"
        stroke={c}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  gift: (c: string) => (
    <>
      <rect x="34" y="47" width="32" height="24" rx="2" fill={c} />
      <rect x="31" y="39" width="38" height="8" rx="2" fill={c} />
      <path d="M50 39 C44 29 36 31 40 36.5 C42 39 47 39 50 39 C53 39 58 39 60 36.5 C64 31 56 29 50 39Z" fill={c} />
    </>
  ),
  firs: (c: string) => (
    <>
      <path d="M50 24 L60 38 H55 L64 50 H58 L67 63 H33 L42 50 H36 L45 38 H40Z" fill={c} />
      <rect x="47" y="63" width="6" height="8" fill={c} />
      <path d="M30 46 L36 56 H33 L39 66 H21 L27 56 H24Z" fill={c} />
      <path d="M70 46 L76 56 H73 L79 66 H61 L67 56 H64Z" fill={c} />
    </>
  ),
  ornament: (c: string) => (
    <>
      <circle cx="50" cy="55" r="15" fill={c} />
      <rect x="45" y="36" width="10" height="6" rx="1" fill={c} />
      <path d="M50 36 C45 28 55 28 50 36" stroke={c} fill="none" strokeWidth="2" />
    </>
  ),
  bell: (c: string) => (
    <>
      <path d="M50 27 C40 27 37 36 37 46 C37 54 34 58 31 62 H69 C66 58 63 54 63 46 C63 36 60 27 50 27Z" fill={c} />
      <circle cx="50" cy="67" r="4.5" fill={c} />
    </>
  ),
  mug: (c: string) => (
    <>
      <path d="M35 43 H59 V64 C59 69 55 72 50 72 H44 C39 72 35 69 35 64Z" fill={c} />
      <path d="M59 48 C67 48 67 61 59 61" stroke={c} strokeWidth="4" fill="none" />
      <path d="M42 37 C40 33 44 31 42 27 M51 37 C49 33 53 31 51 27" stroke={c} strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </>
  ),
  bear: (c: string) => (
    <>
      <circle cx="50" cy="53" r="15" fill={c} />
      <circle cx="38" cy="40" r="5.5" fill={c} />
      <circle cx="62" cy="40" r="5.5" fill={c} />
    </>
  ),
  candle: (c: string) => (
    <>
      <rect x="43" y="43" width="14" height="29" rx="2" fill={c} />
      <path d="M50 24 C55 31 55 36 50 39.5 C45 36 45 31 50 24Z" fill={c} />
    </>
  ),
  penguin: (c: string) => (
    <>
      <ellipse cx="50" cy="52" rx="12.5" ry="18" fill={c} />
      <ellipse cx="36.5" cy="54" rx="3" ry="9" transform="rotate(18 36.5 54)" fill={c} />
      <ellipse cx="63.5" cy="54" rx="3" ry="9" transform="rotate(-18 63.5 54)" fill={c} />
      <path d="M43 69 L39 74 H48Z M57 69 L61 74 H52Z" fill={c} />
    </>
  ),
  star: (c: string) => <polygon points={starPoints(50, 51, 23, 9.5)} fill={c} />,
};

const RED_WAX: Wax = ["#e4636a", "#a8202f", "#5a0a14"];
const GOLD_WAX: Wax = ["#f6dd96", "#cf9d34", "#7a5614"];
const SILVER_WAX: Wax = ["#f2f6fc", "#93a9ca", "#46597c"];
const NAVY_WAX: Wax = ["#7d8fc4", "#2f4078", "#141d40"];
const GOLD = "#d9b25a";
const SILVER = "#a9bcda";
/** 감색 바탕에 흰 눈 점 */
const SNOW_DOTS = "radial-gradient(circle, #fff 1.4px, transparent 2px) 0 0/16px 16px";
/** 체크무늬(깅엄) 안감 */
const gingham = (color: string, base: string) =>
  `repeating-linear-gradient(0deg, ${color} 0 8px, transparent 8px 16px), repeating-linear-gradient(90deg, ${color} 0 8px, transparent 8px 16px), ${base}`;

/** 편지지 20종의 봉투 */
const STYLES: Record<PremiumPaperKey, EnvelopeStyle> = {
  musicbox: {
    env: "#1f5a3a",
    envLight: "#2a7049",
    envDark: "#143f28",
    liner: "radial-gradient(circle, #b3262a 2px, transparent 2.6px) 0 0/14px 14px, #fbf3e4",
    wax: RED_WAX,
    emblem: E.tree,
    trim: { kind: "foil", color: GOLD },
  },
  snowglobe: {
    env: "#cfd8f2",
    envLight: "#e4e9f8",
    envDark: "#b2bfe3",
    liner: `${SNOW_DOTS}, linear-gradient(180deg, #24366e, #3b5bb5)`,
    wax: SILVER_WAX,
    emblem: E.globe,
    trim: { kind: "foil", color: SILVER },
  },
  santa: {
    env: "#1c2a5a",
    envLight: "#2a3d78",
    envDark: "#131e44",
    liner:
      "radial-gradient(circle, #f3d58a 1.3px, transparent 1.9px) 0 0/18px 18px, radial-gradient(circle, rgba(243,213,138,.55) .8px, transparent 1.4px) 9px 9px/18px 18px, #0f1838",
    wax: GOLD_WAX,
    emblem: E.moon,
    trim: { kind: "foil", color: GOLD },
  },
  presents: {
    env: "#1f6b4a",
    envLight: "#2a8059",
    envDark: "#155036",
    liner: "radial-gradient(circle, #f3d58a 1.6px, transparent 2.2px) 0 0/15px 15px, #a8222b",
    wax: GOLD_WAX,
    emblem: E.gift,
    trim: { kind: "ribbon", color: "#c8242f" },
  },
  bells: {
    env: "#1a4d34",
    envLight: "#246243",
    envDark: "#103522",
    liner:
      "repeating-linear-gradient(45deg, rgba(217,178,90,.55) 0 2px, transparent 2px 12px), repeating-linear-gradient(-45deg, rgba(217,178,90,.55) 0 2px, transparent 2px 12px), #8e1b26",
    wax: GOLD_WAX,
    emblem: E.bell,
    trim: { kind: "foil", color: GOLD },
  },
  fireplace: {
    env: "#b4865a",
    envLight: "#c49a70",
    envDark: "#936943",
    liner: "repeating-conic-gradient(#8e2a1f 0 25%, #f3e2c6 0 50%) 0 0/14px 14px",
    wax: ["#d9603f", "#962a17", "#4d1208"],
    emblem: E.flame,
    trim: { kind: "twine" },
  },
  wreath: {
    env: "#f2e9d6",
    envLight: "#fbf6ea",
    envDark: "#e0d3b6",
    liner:
      "repeating-linear-gradient(0deg, transparent 0 14px, rgba(190,40,45,.6) 14px 17px, transparent 17px 28px), repeating-linear-gradient(90deg, transparent 0 14px, rgba(190,40,45,.6) 14px 17px, transparent 17px 28px), #1f5a3a",
    wax: RED_WAX,
    emblem: E.wreath,
    trim: { kind: "foil", color: "#b8913a" },
  },
  lights: {
    env: "#231a38",
    envLight: "#30254b",
    envDark: "#150f24",
    liner:
      "radial-gradient(circle at 18% 72%, rgba(255,120,120,.8) 0 5px, transparent 8px), radial-gradient(circle at 40% 45%, rgba(255,210,110,.85) 0 6px, transparent 9px), radial-gradient(circle at 62% 70%, rgba(120,200,255,.8) 0 5px, transparent 8px), radial-gradient(circle at 50% 22%, rgba(140,255,170,.75) 0 4px, transparent 7px), radial-gradient(circle at 80% 80%, rgba(255,160,230,.75) 0 5px, transparent 8px), #1b1530",
    wax: GOLD_WAX,
    emblem: E.star,
    trim: { kind: "foil", color: GOLD },
  },
  auroraforest: {
    env: "#0c2340",
    envLight: "#163556",
    envDark: "#06142a",
    liner: "linear-gradient(160deg, #0b2a3a, #1f8a74 35%, #5fd3a8 50%, #6b5bd1 72%, #0b1a3a)",
    wax: ["#8fe6c2", "#1f8a66", "#0b3d2c"],
    emblem: E.firs,
    trim: { kind: "foil", color: "#7fd8c0" },
  },
  snowman: {
    env: "#cfe3f7",
    envLight: "#e6f0fb",
    envDark: "#b4cde8",
    liner: "repeating-linear-gradient(0deg, #c8242f 0 7px, #fff 7px 14px)",
    wax: NAVY_WAX,
    emblem: E.snowman,
    trim: { kind: "foil", color: "#8fb0d6" },
  },
  reindeer: {
    env: "#8a5a3a",
    envLight: "#9c6a47",
    envDark: "#6d4529",
    liner: gingham("rgba(60,110,70,.45)", "#f3ead9"),
    wax: RED_WAX,
    emblem: E.reindeer,
    trim: { kind: "twine" },
  },
  gingerbread: {
    env: "#9a5b32",
    envLight: "#ad6b3e",
    envDark: "#7a4524",
    liner:
      "radial-gradient(circle, #e0555a 1.5px, transparent 2.1px) 0 0/17px 13px, radial-gradient(circle, #3e9c7a 1.5px, transparent 2.1px) 8px 6px/17px 13px, #f7ecdb",
    wax: RED_WAX,
    emblem: E.gingerman,
    trim: { kind: "foil", color: "#fff3e2" },
  },
  candycane: {
    env: "#fbf7f2",
    envLight: "#ffffff",
    envDark: "#ebe3d8",
    liner: "repeating-linear-gradient(-45deg, #c8242f 0 9px, #fff 9px 18px)",
    wax: RED_WAX,
    emblem: E.candy,
    trim: { kind: "airmail", colors: ["#c8242f", "#1f6b4a"] },
  },
  ornaments: {
    env: "#f6ead2",
    envLight: "#fbf4e6",
    envDark: "#e6d5b3",
    liner:
      "radial-gradient(circle, #c8242f 3px, transparent 3.6px) 0 0/22px 22px, radial-gradient(circle, #d9b25a 3px, transparent 3.6px) 11px 11px/22px 22px, #1f5a3a",
    wax: ["#cf95dc", "#7a3a8c", "#3d1546"],
    emblem: E.ornament,
    trim: { kind: "foil", color: "#b8913a" },
  },
  poinsettia: {
    env: "#7e1622",
    envLight: "#9a1f2d",
    envDark: "#5c0e17",
    liner: "linear-gradient(135deg, #8a6a22, #f2d68a 30%, #b8902f 55%, #f6e3a6 75%, #9c7a2a)",
    wax: GOLD_WAX,
    emblem: E.poinsettia,
    trim: { kind: "foil", color: GOLD },
  },
  cocoa: {
    env: "#6b3f2a",
    envLight: "#7d4c34",
    envDark: "#50301f",
    liner: gingham("rgba(230,120,130,.45)", "#fff8f2"),
    wax: ["#f7bcc5", "#d0606f", "#7a2433"],
    emblem: E.mug,
    trim: { kind: "foil", color: "#f2c9b8" },
  },
  polarbear: {
    env: "#1e4a6a",
    envLight: "#2a5d82",
    envDark: "#133550",
    liner: `${SNOW_DOTS}, linear-gradient(180deg, #0f2a44, #2f6585)`,
    wax: ["#ffffff", "#d3dbe6", "#7f8da0"],
    emblem: E.bear,
    trim: { kind: "foil", color: SILVER },
  },
  crystal: {
    env: "#e1ebf7",
    envLight: "#f2f6fc",
    envDark: "#c6d4e8",
    liner: `${SNOW_DOTS}, linear-gradient(180deg, #2c4a7a, #41679e)`,
    wax: SILVER_WAX,
    emblem: E.snowflake,
    trim: { kind: "foil", color: SILVER },
  },
  candles: {
    env: "#142a1f",
    envLight: "#1f3a2c",
    envDark: "#0c1c14",
    liner: "radial-gradient(circle at 50% 85%, #ffe4a0, #d9a440 28%, #5a3d12 62%, #1f150a)",
    wax: RED_WAX,
    emblem: E.candle,
    trim: { kind: "foil", color: GOLD },
  },
  penguin: {
    env: "#e6f2fb",
    envLight: "#f4f9fd",
    envDark: "#cadfef",
    liner: "repeating-linear-gradient(90deg, #d94b4b 0 12px, #f2c14e 12px 24px, #3f8f5f 24px 36px, #3d6fc2 36px 48px)",
    wax: NAVY_WAX,
    emblem: E.penguin,
    trim: { kind: "airmail", colors: ["#3d6fc2", "#d94b4b"] },
  },
};

/** 아주 옅은 종이 결(노이즈). 그림 파일 대신 SVG 필터로 만든 무늬를 배경으로 깝니다 */
const PAPER_GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

/** 왁스가 녹아 퍼진 듯한 울퉁불퉁한 동그라미 테두리 (편지지마다 모양이 조금씩 다릅니다) */
function waxBlobPath(seed: number): string {
  const points: string[] = [];
  const n = 60;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 44 + 1.8 * Math.sin(a * 7 + seed) + 1.3 * Math.sin(a * 13 + seed * 2.1) + 0.9 * Math.sin(a * 3 + seed * 0.7);
    points.push(`${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${points.join(" L")} Z`;
}

/** 왁스 도장 그림 한 장 (두 조각으로 잘라 쓰려고 같은 그림을 두 번 그립니다) */
function WaxSealArt({ paper, style, seed }: { paper: PremiumPaperKey; style: EnvelopeStyle; seed: number }) {
  const [light, mid, dark] = style.wax;
  const blob = useMemo(() => waxBlobPath(seed), [seed]);
  const id = `wax-${paper}`;
  // 문양을 조금 크게(1.15배) 그려서 폰 화면에서도 알아보기 쉽게 합니다
  const emblem = (color: string, dx: number, dy: number, opacity: number) => (
    <g transform={`translate(${dx} ${dy}) translate(50 50) scale(1.15) translate(-50 -50)`} opacity={opacity}>
      {style.emblem(color)}
    </g>
  );
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-body`} cx="36%" cy="30%" r="78%">
          <stop offset="0" stopColor={light} />
          <stop offset=".45" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
        {/* 도장으로 눌린 가운데: 바깥보다 어둡고, 빛이 오른쪽 아래에서 들어와 오목해 보입니다 */}
        <radialGradient id={`${id}-press`} cx="62%" cy="66%" r="72%">
          <stop offset="0" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      </defs>
      <path d={blob} fill={`url(#${id}-body)`} />
      <circle cx="50" cy="50" r="32" fill={`url(#${id}-press)`} />
      <circle cx="50.8" cy="50.8" r="32" fill="none" stroke={light} strokeOpacity=".6" strokeWidth="1.4" />
      <circle cx="49.4" cy="49.4" r="32" fill="none" stroke={dark} strokeOpacity=".7" strokeWidth="1.2" />
      {/* 문양: 그림자 → 빛 → 본색 순서로 겹쳐 그려서 도드라져 보이게 합니다 */}
      {emblem(dark, 0.9, 0.9, 0.75)}
      {emblem(light, -0.7, -0.7, 0.55)}
      {emblem(mid, 0, 0, 1)}
      <ellipse cx="34" cy="27" rx="14" ry="6" fill="#fff" opacity=".3" transform="rotate(-32 34 27)" />
    </svg>
  );
}

// 쪼개질 때 갈라지는 지그재그 선(왼쪽 조각 / 오른쪽 조각)
const LEFT_HALF = "polygon(0 0, 52% 0, 46% 22%, 55% 40%, 45% 58%, 54% 78%, 48% 100%, 0 100%)";
const RIGHT_HALF = "polygon(52% 0, 100% 0, 100% 100%, 48% 100%, 54% 78%, 45% 58%, 55% 40%, 46% 22%)";
// 튀는 왁스 부스러기의 날아가는 방향
const CRUMBS = [
  { dx: -34, dy: 18 },
  { dx: -20, dy: 40 },
  { dx: 6, dy: 46 },
  { dx: 26, dy: 34 },
  { dx: 38, dy: 12 },
  { dx: -8, dy: -22 },
];

const KEYFRAMES = `
@keyframes es-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-5px); }
}
@keyframes es-press {
  0% { transform: scale(1); }
  45% { transform: scale(0.86); }
  100% { transform: scale(1); }
}
@keyframes es-left {
  0%, 28% { transform: none; opacity: 1; }
  100% { transform: translate(-28px, 54px) rotate(-40deg); opacity: 0; }
}
@keyframes es-right {
  0%, 28% { transform: none; opacity: 1; }
  100% { transform: translate(26px, 60px) rotate(32deg); opacity: 0; }
}
@keyframes es-crumb {
  0% { transform: translate(0, 0) scale(1); opacity: 0; }
  20% { opacity: 1; }
  100% { transform: translate(var(--dx), var(--dy)) scale(0.5); opacity: 0; }
}
@keyframes es-gloss {
  0%, 65% { transform: translateX(-70px) rotate(25deg); }
  100% { transform: translateX(80px) rotate(25deg); }
}
`;

type Stage = "idle" | "crack" | "open" | "rise";
const ORDER: Stage[] = ["idle", "crack", "open", "rise"];
/** 누른 뒤 → 뚜껑 열림 → 편지지 올라옴 → onOpened 까지의 시각(ms) */
const T_OPEN = 420;
const T_RISE = 1000;
const T_DONE = 1750;

interface SealedEnvelopeProps {
  paper: PremiumPaperKey;
  /** 봉투 아래 안내 문구 (예: 封蝋を押して開ける) */
  hint: string;
  /** 편지지가 다 올라온 뒤 한 번 불립니다 → 편지지 화면으로 넘어가면 됩니다 */
  onOpened: () => void;
}

export function SealedEnvelope({ paper, hint, onOpened }: SealedEnvelopeProps) {
  const style = STYLES[paper];
  const look = PREMIUM_LOOKS[paper];
  const seed = PREMIUM_PAPER_KEYS.indexOf(paper) * 1.7 + 0.4;
  const [stage, setStage] = useState<Stage>("idle");
  const at = (s: Stage) => ORDER.indexOf(stage) >= ORDER.indexOf(s);

  // 화면이 봉투(300px)보다 좁으면 통째로 줄입니다
  const boxRef = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setScale(Math.min(1, entry.contentRect.width / (W + 8))));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // 창이 닫히면 남은 타이머를 지웁니다 (닫힌 뒤에 상태를 바꾸지 않게)
  const timers = useRef<number[]>([]);
  const onOpenedRef = useRef(onOpened);
  useEffect(() => {
    onOpenedRef.current = onOpened;
  }, [onOpened]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const open = () => {
    if (stage !== "idle") return;
    setStage("crack");
    timers.current = [
      window.setTimeout(() => setStage("open"), T_OPEN),
      window.setTimeout(() => setStage("rise"), T_RISE),
      window.setTimeout(() => onOpenedRef.current(), T_DONE),
    ];
  };

  const flapFront: CSSProperties = {
    background: `linear-gradient(180deg, ${style.envLight}, ${style.env})`,
    clipPath: "polygon(0 0, 100% 0, 50% 100%)",
    backfaceVisibility: "hidden",
  };
  const trim = style.trim;

  return (
    <span ref={boxRef} className="block w-full" style={{ height: TOTAL_H * scale }}>
      <style>{KEYFRAMES}</style>
      <button
        type="button"
        onClick={open}
        aria-label={hint}
        className="mx-auto flex flex-col items-center gap-6"
        style={{ width: W, paddingTop: TOP_ROOM, transform: `scale(${scale})`, transformOrigin: "top center" }}
      >
        <span
          className="relative block"
          style={{
            width: W,
            height: H,
            perspective: 1000,
            animation: stage === "idle" ? "es-float 3.2s ease-in-out infinite" : undefined,
          }}
        >
          {/* 바닥 그림자 */}
          <span
            className="absolute -bottom-5 left-1/2 h-6 w-[86%] -translate-x-1/2 rounded-[50%] bg-black/30 blur-md"
            aria-hidden="true"
          />

          {/* 1) 봉투 뒤판 */}
          <span className="absolute inset-0 rounded-[10px]" style={{ background: style.envDark, zIndex: 0 }} />

          {/* 2) 뚜껑: 윗변을 축으로 젖혀집니다. 앞면은 봉투 색, 뒷면은 안감 무늬 */}
          <span
            className="absolute left-0 top-0"
            style={{
              width: W,
              height: FLAP_H,
              transformOrigin: "top",
              transformStyle: "preserve-3d",
              transform: `rotateX(${at("open") ? 180 : 0}deg)`,
              transition: "transform 620ms cubic-bezier(0.45, 0, 0.2, 1)",
              zIndex: at("rise") ? 1 : 4,
            }}
          >
            <span className="absolute inset-0" style={flapFront}>
              {trim.kind === "foil" && (
                <svg viewBox={`0 0 ${W} ${FLAP_H}`} className="absolute inset-0 size-full" aria-hidden="true">
                  <polyline
                    points={`14,7 ${W - 14},7 ${W / 2},${FLAP_H - 13} 14,7`}
                    fill="none"
                    stroke={trim.color}
                    strokeWidth="1.3"
                  />
                </svg>
              )}
            </span>
            {/* 뒷면(안감): 미리 뒤집어 두어서, 뚜껑이 다 젖혀지면 위를 향한 세모로 보입니다 */}
            <span
              className="absolute inset-0"
              style={{
                transform: "rotateX(180deg)",
                backfaceVisibility: "hidden",
                clipPath: "polygon(50% 0, 100% 100%, 0 100%)",
                background: style.env,
              }}
            >
              <span
                className="absolute inset-0"
                style={{ background: style.liner, clipPath: "polygon(50% 11%, 94% 96%, 6% 96%)" }}
              />
            </span>
          </span>

          {/* 3) 안에 든 편지지: 뚜껑이 열리면 위로 올라옵니다 */}
          <span
            className="absolute rounded-md shadow-[0_2px_8px_rgba(0,0,0,0.22)] ring-1 ring-white/30"
            style={{
              ...look.background,
              left: 16,
              right: 16,
              top: 10,
              height: H - 22,
              zIndex: 2,
              transform: `translateY(${at("rise") ? -118 : 0}px)`,
              transition: "transform 700ms cubic-bezier(0.2, 0.8, 0.2, 1)",
            }}
          >
            <span
              className="absolute inset-x-5 top-7 h-20"
              style={{ backgroundImage: `repeating-linear-gradient(transparent 0 15px, ${look.line} 15px 16px)` }}
            />
          </span>

          {/* 4) 봉투 앞주머니(양옆·아래 접힌 면): 편지지를 가립니다 */}
          <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" style={{ zIndex: 3 }} aria-hidden="true">
            <defs>
              <filter id={`flap-shadow-${paper}`} x="-10%" y="-10%" width="120%" height="140%">
                <feGaussianBlur stdDeviation="3" />
              </filter>
            </defs>
            <path d={`M0 10 Q0 0 10 0 L${W / 2 + 6} 112 L10 ${H} Q0 ${H} 0 ${H - 10} Z`} fill={style.env} />
            <path
              d={`M${W} 10 Q${W} 0 ${W - 10} 0 L${W / 2 - 6} 112 L${W - 10} ${H} Q${W} ${H} ${W} ${H - 10} Z`}
              fill={style.env}
            />
            <path
              d={`M0 ${H - 10} L${W / 2} 92 L${W} ${H - 10} Q${W} ${H} ${W - 10} ${H} L10 ${H} Q0 ${H} 0 ${H - 10} Z`}
              fill={style.envLight}
            />
            {/* 접힌 자리의 옅은 그림자 */}
            <path d={`M4 ${H - 6} L${W / 2} 92 L${W - 4} ${H - 6}`} fill="none" stroke="rgba(0,0,0,.14)" strokeWidth="1.2" />
            {trim.kind === "foil" && (
              <polyline
                points={`18,${H - 9} ${W / 2},${104} ${W - 18},${H - 9}`}
                fill="none"
                stroke={trim.color}
                strokeWidth="1.3"
              />
            )}
            {/* 닫힌 뚜껑이 앞주머니에 드리우는 그림자: 뚜껑이 열리면 사라집니다 */}
            <polygon
              points={`0,0 ${W / 2},${FLAP_H + 8} ${W},0`}
              fill="rgba(0,0,0,.28)"
              filter={`url(#flap-shadow-${paper})`}
              style={{ opacity: at("open") ? 0 : 1, transition: "opacity 300ms" }}
            />
          </svg>

          {/* 5) 가장자리 꾸밈: 에어메일 줄무늬 · 노끈 · 리본 */}
          {trim.kind === "airmail" && (
            <span
              className="pointer-events-none absolute inset-0 rounded-[10px]"
              style={{
                zIndex: 5,
                padding: 7,
                background: `repeating-linear-gradient(-45deg, ${trim.colors[0]} 0 11px, #fff 11px 18px, ${trim.colors[1]} 18px 29px, #fff 29px 36px)`,
                WebkitMask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
                mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
              }}
            />
          )}
          {trim.kind === "twine" && (
            <span
              className="pointer-events-none absolute -bottom-1 -top-1 left-1/2 w-[3px] -translate-x-1/2 rounded-full"
              style={{
                zIndex: 5,
                background: "repeating-linear-gradient(170deg, #efe2c4 0 3px, #c9b48a 3px 5px)",
                boxShadow: "1px 0 1px rgba(0,0,0,.25)",
                opacity: at("crack") ? 0 : 1,
                transition: "opacity 250ms",
              }}
            />
          )}
          {trim.kind === "ribbon" && (
            // 선물 상자처럼 세로·가로로 두른 리본: 봉인이 깨지면 풀려서 사라집니다
            <span
              className="pointer-events-none absolute inset-0"
              style={{ zIndex: 5, opacity: at("crack") ? 0 : 1, transition: "opacity 300ms" }}
            >
              <span
                className="absolute -bottom-1 -top-1 left-1/2 w-4 -translate-x-1/2"
                style={{ background: `linear-gradient(90deg, ${trim.color}, #e2505a 50%, ${trim.color})` }}
              />
              <span
                className="absolute -left-1 -right-1 h-4"
                style={{
                  top: FLAP_H - 18,
                  background: `linear-gradient(180deg, ${trim.color}, #e2505a 50%, ${trim.color})`,
                }}
              />
            </span>
          )}

          {/* 6) 종이 결: 봉투 전체에 아주 옅게 깝니다 */}
          <span
            className="pointer-events-none absolute inset-0 rounded-[10px] mix-blend-multiply"
            style={{ zIndex: 6, backgroundImage: PAPER_GRAIN, opacity: 0.18 }}
          />

          {/* 7) 왁스 도장: 누르면 꾹 눌렸다가 두 조각으로 쪼개져 떨어집니다 */}
          <span
            className="absolute"
            style={{
              zIndex: 7,
              width: SEAL,
              height: SEAL,
              left: W / 2 - SEAL / 2,
              top: FLAP_H - 10 - SEAL / 2,
              filter: "drop-shadow(0 3px 3px rgba(0,0,0,.35))",
              animation: at("crack") ? "es-press 180ms ease-out both" : undefined,
            }}
          >
            <span
              className="absolute inset-0"
              style={{ clipPath: LEFT_HALF, animation: at("crack") ? "es-left 620ms ease-in both" : undefined }}
            >
              <WaxSealArt paper={paper} style={style} seed={seed} />
            </span>
            <span
              className="absolute inset-0"
              style={{ clipPath: RIGHT_HALF, animation: at("crack") ? "es-right 620ms ease-in both" : undefined }}
            >
              <WaxSealArt paper={paper} style={style} seed={seed} />
            </span>
            {/* 왁스 위를 천천히 훑고 지나가는 광택 */}
            {!at("crack") && (
              <span className="absolute inset-[14%] overflow-hidden rounded-full" aria-hidden="true">
                <span
                  className="absolute -top-4 left-1/2 h-[140%] w-3 bg-white/35 blur-[2px]"
                  style={{ animation: "es-gloss 3.4s ease-in-out infinite" }}
                />
              </span>
            )}
            {CRUMBS.map((c, i) => (
              <span
                key={i}
                className="absolute left-1/2 top-1/2 size-[6px] rounded-full"
                style={
                  {
                    background: style.wax[1],
                    "--dx": `${c.dx}px`,
                    "--dy": `${c.dy}px`,
                    opacity: 0,
                    animation: at("crack") ? `es-crumb 560ms ease-out ${120 + i * 15}ms both` : undefined,
                  } as CSSProperties
                }
              />
            ))}
          </span>
        </span>
        <span
          className="text-xs tracking-wider opacity-60"
          style={{ opacity: at("crack") ? 0 : undefined, transition: "opacity 250ms" }}
        >
          {hint}
        </span>
      </button>
    </span>
  );
}
