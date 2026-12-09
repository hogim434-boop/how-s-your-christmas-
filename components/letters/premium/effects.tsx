"use client";

// 유료 편지지 견본 3종 (12.9, 시안 단계 — 아직 실제 편지에는 쓰이지 않습니다)
//
// 무료 편지지(밝은 종이 + 작은 장식)와 "확실히 다르게" 보이도록 세 가지를 지켰습니다.
//  1) 종이 전체가 그림: 바탕·위·아래까지 꽉 채운 그림
//  2) 살아 있음: 눈이 내리고, 별·금박이 반짝임 (CSS 움직임이라 가볍습니다)
//  3) 진한 색도 가능: 밤하늘·벨벳처럼 어두운 종이에 밝은 글자
//
//  - penguin : 귀여움 「펭귄의 겨울」  하늘색 종이, 위에 깃발 줄, 아래 펭귄 둘과 눈사람, 내리는 눈
//  - night   : 커플   「밤하늘의 두 사람」 남색 밤하늘, 반짝이는 별·별똥별, 언덕 위 두 사람과 하트
//  - velvet  : 고급   「금박 벨벳」   짙은 초록 벨벳, 금색 두 줄 테두리와 모서리 장식, 금빛이 테두리를 훑고 지나감
//
// 💡 움직임은 transform·opacity만 바꿉니다. 화면을 다시 계산하지 않아서 뒤에서 3D 마을이 돌아도 가볍습니다.

import { useContext, type CSSProperties, type ReactNode } from "react";
import { LocaleContext } from "@/i18n/LocaleContext";

export type PremiumKey = "penguin" | "night" | "velvet" | "lights" | "holo";

const LINE_HEIGHT = 32;

type Look = {
  background: CSSProperties;
  padding: string;
  ink: string;
  accentInk: string;
  line: string;
};

export const PREMIUM_LOOK: Record<PremiumKey, Look> = {
  penguin: {
    background: {
      backgroundColor: "#e6f2fb",
      // 옅은 물방울 무늬
      backgroundImage: "radial-gradient(rgba(255,255,255,0.9) 1.6px, transparent 2px)",
      backgroundSize: "18px 18px",
    },
    padding: "62px 26px 132px",
    ink: "#24476b",
    accentInk: "#d0453b",
    line: "rgba(36,71,107,0.16)",
  },
  night: {
    background: { background: "linear-gradient(180deg, #0c1838 0%, #1b2f63 62%, #2c4683 100%)" },
    padding: "70px 26px 128px",
    ink: "#f6ecd4",
    accentInk: "#ffd98a",
    line: "rgba(255,255,255,0.14)",
  },
  velvet: {
    background: {
      // 벨벳: 가운데가 밝고 가장자리가 어두운 초록 + 아주 가는 결
      background:
        "radial-gradient(120% 80% at 50% 30%, #1f5a40 0%, #123d2c 55%, #0a2619 100%), repeating-linear-gradient(45deg, rgba(255,255,255,0.02) 0 2px, transparent 2px 4px)",
      backgroundBlendMode: "overlay",
    },
    padding: "96px 34px 54px",
    ink: "#f3e6c4",
    accentInk: "#e6c36f",
    line: "rgba(230,195,111,0.22)",
  },
  // 일루미네이션: 어두운 밤 종이, 테두리를 따라 전구가 차례로 켜지고 뒤에 큰 빛망울이 떠다님
  lights: {
    background: { background: "radial-gradient(120% 90% at 50% 40%, #2b2140 0%, #19142a 70%, #110d1e 100%)" },
    padding: "54px 34px 50px",
    ink: "#fbeedd",
    accentInk: "#ffcf7a",
    line: "rgba(255,207,122,0.18)",
  },
  // 홀로그램: 무지개빛이 천천히 흐르는 종이 + 반짝이
  holo: {
    background: { backgroundColor: "#f3ecff" },
    padding: "54px 28px 40px",
    ink: "#4a3a66",
    accentInk: "#8a4fc0",
    line: "rgba(74,58,102,0.16)",
  },
};

export function PremiumPaper({
  paper,
  senderName,
  content,
}: {
  paper: PremiumKey;
  senderName: string;
  content: string;
}) {
  const look = PREMIUM_LOOK[paper];
  return (
    <article
      className="relative flex min-h-[460px] w-full max-w-[340px] flex-col overflow-hidden rounded-[20px] shadow-[0_14px_40px_rgba(8,12,30,0.35)]"
      style={{ ...look.background, padding: look.padding, color: look.ink }}
    >
      <style>{PP_KEYFRAMES}</style>
      {paper === "penguin" && <PenguinDecor />}
      {paper === "night" && <NightDecor />}
      {paper === "velvet" && <VelvetDecor />}
      {paper === "lights" && <LightsDecor />}
      {paper === "holo" && <HoloDecor />}
      <p
        className="relative flex-1 whitespace-pre-wrap break-words text-base"
        style={{
          lineHeight: `${LINE_HEIGHT}px`,
          backgroundImage: `repeating-linear-gradient(transparent 0 ${LINE_HEIGHT - 1}px, ${look.line} ${LINE_HEIGHT - 1}px ${LINE_HEIGHT}px)`,
        }}
      >
        {content}
      </p>
      <p className="relative pt-3 text-right text-[15px] font-semibold" style={{ color: look.accentInk }}>
        {senderName}より
      </p>
    </article>
  );
}

const LAYER = "pointer-events-none absolute select-none";

/** 내리는 눈 (정해 둔 값이라 서버·브라우저 그림이 어긋나지 않음) */
export function Snowfall({ count, color, opacity }: { count: number; color: string; opacity: number }) {
  return (
    <span aria-hidden="true" className={`${LAYER} inset-0 overflow-hidden`}>
      {Array.from({ length: count }, (_, i) => {
        const size = 3 + ((i * 7) % 4);
        return (
          <span
            key={i}
            className="absolute -top-2 rounded-full"
            style={{
              left: `${(i * 41) % 100}%`,
              width: size,
              height: size,
              backgroundColor: color,
              opacity,
              ["--drift" as string]: `${((i % 3) - 1) * 14}px`,
              animation: `pp-snow ${7 + ((i * 13) % 6)}s linear ${-((i * 17) % 11)}s infinite`,
            }}
          />
        );
      })}
    </span>
  );
}

function Svg({ className, viewBox, children }: { className: string; viewBox: string; children: ReactNode }) {
  return (
    <svg aria-hidden="true" className={`${LAYER} ${className}`} viewBox={viewBox} preserveAspectRatio="xMidYMax slice">
      {children}
    </svg>
  );
}

// ── 펭귄의 겨울 ──
function Penguin({ x, flip, scarf }: { x: number; flip?: boolean; scarf: string }) {
  return (
    <g transform={`translate(${x} 70) ${flip ? "scale(-1 1)" : ""}`}>
      <g style={{ animation: "pp-waddle 1.8s ease-in-out infinite", transformOrigin: "0px 22px" }}>
        <ellipse cx="0" cy="22" rx="9" ry="3" fill="#f4a43a" />
        <ellipse cx="0" cy="0" rx="15" ry="21" fill="#2b3448" />
        <ellipse cx="0" cy="4" rx="10" ry="15" fill="#fff" />
        <circle cx="-4" cy="-10" r="2" fill="#2b3448" />
        <circle cx="4" cy="-10" r="2" fill="#2b3448" />
        <circle cx="-7" cy="-5" r="2.4" fill="#ff9fa8" opacity="0.7" />
        <circle cx="7" cy="-5" r="2.4" fill="#ff9fa8" opacity="0.7" />
        <path d="M-3 -6 L3 -6 L0 -2 Z" fill="#f4a43a" />
        <rect x="-13" y="-1" width="26" height="5" rx="2.5" fill={scarf} />
        <rect x="6" y="1" width="5" height="11" rx="2" fill={scarf} />
      </g>
    </g>
  );
}

export function PenguinDecor() {
  const flags = ["#d0453b", "#3f8f5a", "#f2b632", "#4a86c5"];
  return (
    <>
      {/* 위: 깃발 줄 (살랑살랑) */}
      <Svg className="inset-x-0 top-0 h-[54px] w-full" viewBox="0 0 340 54">
        <g style={{ animation: "pp-sway 3.2s ease-in-out infinite", transformOrigin: "170px 0px" }}>
          <path d="M-5 10 Q170 40 345 10" fill="none" stroke="#8a6a4a" strokeWidth="1.4" />
          {Array.from({ length: 11 }, (_, i) => {
            const x = 8 + i * 30;
            const y = 10 + 30 * (1 - ((x - 170) / 175) ** 2) * 0.86;
            return <path key={i} d={`M${x - 9} ${y} L${x + 9} ${y} L${x} ${y + 17} Z`} fill={flags[i % 4]} />;
          })}
        </g>
      </Svg>
      {/* 아래: 눈 언덕, 펭귄 둘, 눈사람, 작은 트리 */}
      <Svg className="inset-x-0 bottom-0 h-[120px] w-full" viewBox="0 0 340 120">
        <path d="M0 78 C70 60 120 72 180 70 C240 68 290 56 340 66 V120 H0 Z" fill="#ffffff" />
        <path d="M0 96 C80 86 160 98 240 92 C290 88 320 92 340 90 V120 H0 Z" fill="#d6e8f6" />
        {/* 작은 트리 */}
        <g transform="translate(40 26)">
          <path d="M18 0 L34 28 H26 L38 48 H-2 L10 28 H2 Z" fill="#3f8f5a" />
          <rect x="14" y="48" width="8" height="8" fill="#8a5a3a" />
          <circle cx="12" cy="34" r="2.2" fill="#f2b632" style={{ animation: "pp-blink 1.6s ease-in-out infinite" }} />
          <circle cx="24" cy="40" r="2.2" fill="#d0453b" style={{ animation: "pp-blink 1.6s ease-in-out -0.8s infinite" }} />
          <circle cx="18" cy="20" r="2.2" fill="#4a86c5" style={{ animation: "pp-blink 1.6s ease-in-out -0.4s infinite" }} />
        </g>
        {/* 눈사람 */}
        <g transform="translate(276 30)">
          <circle cx="0" cy="30" r="17" fill="#fff" stroke="#cfe0ef" />
          <circle cx="0" cy="6" r="12" fill="#fff" stroke="#cfe0ef" />
          <circle cx="-4" cy="3" r="1.6" fill="#2b3448" />
          <circle cx="4" cy="3" r="1.6" fill="#2b3448" />
          <path d="M0 6 L9 8 L0 9 Z" fill="#f4a43a" />
          <rect x="-11" y="-9" width="22" height="5" rx="1" fill="#2b3448" />
          <rect x="-7" y="-20" width="14" height="12" rx="1" fill="#2b3448" />
          <rect x="-12" y="14" width="24" height="4" rx="2" fill="#d0453b" />
        </g>
        <Penguin x={150} scarf="#d0453b" />
        <Penguin x={190} flip scarf="#3f8f5a" />
        {/* 두 펭귄 사이 하트 */}
        <path
          d="M170 38 c-4 -6 -12 -3 -10 3 c1 3 10 9 10 9 s9 -6 10 -9 c2 -6 -6 -9 -10 -3 Z"
          fill="#ff7c8a"
          style={{ animation: "pp-float 2.6s ease-in-out infinite", transformOrigin: "170px 44px" }}
        />
      </Svg>
      <Glitter count={22} color="#ffffff" />
      <Snowfall count={18} color="#ffffff" opacity={0.95} />
    </>
  );
}

// ── 밤하늘의 두 사람 ──
const NIGHT_STARS = [
  [24, 20], [62, 44], [96, 16], [140, 34], [182, 12], [214, 46], [250, 22], [300, 40], [318, 14], [40, 62], [120, 58],
  [282, 64], [20, 300], [318, 260], [30, 200], [312, 180],
] as const;

function NightDecor() {
  return (
    <>
      <Aurora />
      {/* 별 (종이 전체에 흩어져 반짝임) */}
      <Svg className="inset-0 size-full" viewBox="0 0 340 460">
        {NIGHT_STARS.map(([x, y], i) => (
          <path
            key={i}
            d={`M${x} ${y - 3.5} L${x + 1} ${y - 1} L${x + 3.5} ${y} L${x + 1} ${y + 1} L${x} ${y + 3.5} L${x - 1} ${y + 1} L${x - 3.5} ${y} L${x - 1} ${y - 1} Z`}
            fill="#fff4cf"
            style={{ animation: `pp-twinkle ${2 + (i % 4) * 0.7}s ease-in-out ${-i * 0.41}s infinite`, transformOrigin: `${x}px ${y}px` }}
          />
        ))}
        {/* 초승달 */}
        <circle cx="290" cy="34" r="20" fill="#fff4cf" opacity="0.16" />
        <path d="M296 20 A15 15 0 1 0 296 48 A11 11 0 1 1 296 20 Z" fill="#fff4cf" />
      </Svg>
      {/* 별똥별: 가끔 가로질러 지나감 */}
      <span
        aria-hidden="true"
        className={`${LAYER} left-[30%] top-[10%] h-[2px] w-[70px] rounded-full`}
        style={{
          background: "linear-gradient(90deg, rgba(255,244,207,0), #fff4cf)",
          animation: "pp-shoot 6s ease-in 1s infinite",
        }}
      />
      {/* 아래: 언덕 위 두 사람과 떠오르는 하트 */}
      <Svg className="inset-x-0 bottom-0 h-[118px] w-full" viewBox="0 0 340 118">
        <path d="M0 74 C80 54 150 62 200 70 C260 80 300 62 340 66 V118 H0 Z" fill="#0a1430" />
        <path d="M0 96 C90 84 180 100 340 88 V118 H0 Z" fill="#070e24" />
        {/* 작은 나무 */}
        <path d="M60 30 L76 66 H44 Z" fill="#0a1430" />
        <path d="M86 44 L98 70 H74 Z" fill="#0a1430" />
        {/* 두 사람 (손을 잡고 서 있음) */}
        <g fill="#0a1430">
          <circle cx="226" cy="38" r="7" />
          <path d="M216 72 C216 54 220 47 226 47 C232 47 236 54 236 72 Z" />
          <circle cx="252" cy="36" r="7.5" />
          <path d="M242 72 C242 53 246 45 252 45 C258 45 262 53 262 72 Z" />
          <path d="M234 56 Q239 60 244 56" stroke="#0a1430" strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
        <path
          d="M239 22 c-3 -5 -10 -3 -8 2.5 c1 2.5 8 7.5 8 7.5 s7 -5 8 -7.5 c2 -5.5 -5 -7.5 -8 -2.5 Z"
          fill="#ff8fa3"
          style={{ animation: "pp-float 2.8s ease-in-out infinite", transformOrigin: "239px 28px" }}
        />
      </Svg>
      <Snowfall count={12} color="#ffffff" opacity={0.55} />
    </>
  );
}

// ── 금박 벨벳 ──
/** 모서리 장식 하나 (왼쪽 위 기준, 나머지는 뒤집어서 씀) */
function Flourish({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={`${LAYER} size-[46px] ${className}`} viewBox="0 0 46 46">
      <g fill="none" stroke="url(#pp-gold)" strokeWidth="1.6" strokeLinecap="round">
        <path d="M4 30 C4 14 14 4 30 4" />
        <path d="M10 26 C10 17 17 10 26 10" />
        <path d="M30 4 C36 4 38 10 34 12 C31 13 29 10 31 8" />
        <path d="M4 30 C4 36 10 38 12 34 C13 31 10 29 8 31" />
      </g>
      <circle cx="12" cy="12" r="2.4" fill="url(#pp-gold)" />
    </svg>
  );
}

function VelvetDecor() {
  return (
    <>
      {/* 금색 그라데이션 정의 (테두리·장식이 함께 씀) */}
      <svg aria-hidden="true" className="absolute size-0">
        <defs>
          <linearGradient id="pp-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#b8893a" />
            <stop offset="0.45" stopColor="#f6e1a6" />
            <stop offset="0.6" stopColor="#d8b25c" />
            <stop offset="1" stopColor="#a87a2e" />
          </linearGradient>
        </defs>
      </svg>
      {/* 금색 두 줄 테두리 */}
      <span aria-hidden="true" className={`${LAYER} inset-3 rounded-[12px] border-[1.5px] border-[#d8b25c]/85`} />
      <span aria-hidden="true" className={`${LAYER} inset-[18px] rounded-[9px] border border-[#d8b25c]/45`} />
      {/* 테두리를 훑고 지나가는 금빛 (테두리 모양으로만 보이게 가림) */}
      <span
        aria-hidden="true"
        className={`${LAYER} inset-3 overflow-hidden rounded-[12px]`}
        style={{
          padding: 2,
          WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      >
        <span
          className="absolute -inset-y-10 left-0 w-1/3"
          style={{
            background: "linear-gradient(100deg, transparent, rgba(255,248,224,0.95), transparent)",
            animation: "pp-sheen 4.5s ease-in-out infinite",
          }}
        />
      </span>
      {/* 모서리 장식 4개 */}
      <Flourish className="left-1 top-1" />
      <Flourish className="right-1 top-1 -scale-x-100" />
      <Flourish className="bottom-1 left-1 -scale-y-100" />
      <Flourish className="bottom-1 right-1 -scale-100" />
      {/* 위 가운데: 금색 종 + 리본 (살짝 흔들림) */}
      <svg aria-hidden="true" className={`${LAYER} left-1/2 top-6 h-[62px] w-[120px] -translate-x-1/2`} viewBox="0 0 120 62">
        <g fill="none" stroke="url(#pp-gold)" strokeWidth="1.4">
          <path d="M8 34 C30 34 40 26 48 20" />
          <path d="M112 34 C90 34 80 26 72 20" />
          <path d="M14 40 C30 40 38 36 44 32" />
          <path d="M106 40 C90 40 82 36 76 32" />
        </g>
        <g style={{ animation: "pp-ring 2.4s ease-in-out infinite", transformOrigin: "60px 6px" }}>
          <path d="M60 6 C48 6 46 18 46 28 C46 36 42 40 40 44 H80 C78 40 74 36 74 28 C74 18 72 6 60 6 Z" fill="url(#pp-gold)" />
          <circle cx="60" cy="47" r="4" fill="#e6c36f" />
          <path d="M50 16 C52 12 56 10 60 10" stroke="#fff6d8" strokeWidth="1.6" fill="none" opacity="0.8" strokeLinecap="round" />
        </g>
        <path d="M60 4 C54 -2 48 2 52 6 C55 8 60 6 60 6 C60 6 65 8 68 6 C72 2 66 -2 60 4 Z" fill="#b3263a" />
      </svg>
      <p
        aria-hidden="true"
        className={`${LAYER} inset-x-0 top-[74px] text-center text-[11px] font-semibold tracking-[0.32em]`}
        style={{ color: "#e6c36f" }}
      >
        MERRY CHRISTMAS
      </p>
      {/* 종이 전체를 훑고 지나가는 금박 광택 + 금빛 반짝이 */}
      <Sheen color="rgba(255,236,180,0.16)" />
      <Glitter count={18} color="#f6dc95" />
      {/* 금가루: 천천히 떨어지는 작은 금색 점 */}
      <Snowfall count={10} color="#f1d58a" opacity={0.6} />
    </>
  );
}

// ── 공용 이펙트 ──

/** 반짝이 가루: 종이 곳곳에서 네 갈래 반짝임이 톡 켜졌다 꺼짐 */
export function Glitter({ count, color }: { count: number; color: string }) {
  return (
    <span aria-hidden="true" className={`${LAYER} inset-0`}>
      {Array.from({ length: count }, (_, i) => {
        const size = 7 + ((i * 5) % 8);
        return (
          <svg
            key={i}
            viewBox="0 0 20 20"
            className="absolute"
            style={{
              left: `${(i * 53 + 7) % 96}%`,
              top: `${(i * 31 + 11) % 94}%`,
              width: size,
              height: size,
              animation: `pp-glint ${1.8 + (i % 5) * 0.5}s ease-in-out ${-((i * 0.37) % 3)}s infinite`,
            }}
          >
            <path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0 Z" fill={color} />
          </svg>
        );
      })}
    </span>
  );
}

/** 오로라: 흐릿한 초록·보라 빛 띠가 천천히 출렁임 */
export function Aurora() {
  return (
    <span aria-hidden="true" className={`${LAYER} inset-x-0 top-0 h-[260px] overflow-hidden`}>
      {[
        { top: 20, color: "rgba(90,255,190,0.45)", dur: 9, delay: 0 },
        { top: 60, color: "rgba(150,120,255,0.4)", dur: 12, delay: -4 },
        { top: 100, color: "rgba(80,210,255,0.3)", dur: 10, delay: -7 },
      ].map((b, i) => (
        <span
          key={i}
          className="absolute -left-1/4 h-[70px] w-[150%] rounded-[50%]"
          style={{
            top: b.top,
            background: `linear-gradient(90deg, transparent, ${b.color} 30%, ${b.color} 60%, transparent)`,
            filter: "blur(16px)",
            willChange: "transform",
            animation: `pp-aurora ${b.dur}s ease-in-out ${b.delay}s infinite`,
          }}
        />
      ))}
    </span>
  );
}

/** 광택: 대각선 빛줄기가 종이 전체를 천천히 훑고 지나감 */
export function Sheen({ color }: { color: string }) {
  return (
    <span aria-hidden="true" className={`${LAYER} inset-0 overflow-hidden`}>
      <span
        className="absolute -inset-y-1/4 left-0 w-1/2"
        style={{
          background: `linear-gradient(105deg, transparent 20%, ${color} 50%, transparent 80%)`,
          animation: "pp-sweep 5s ease-in-out infinite",
        }}
      />
    </span>
  );
}

// ── 일루미네이션 ──
const BULB_COLORS = ["#ff6b6b", "#ffd36b", "#6be3a0", "#6bb8ff"];

/** 테두리를 따라 놓인 전구 위치 (%). 위→오른쪽→아래→왼쪽 순서라 차례로 켜짐이 한 바퀴 돕니다 */
const BORDER_BULBS: [number, number][] = [
  ...Array.from({ length: 9 }, (_, i) => [6 + i * 11, 2.2] as [number, number]),
  ...Array.from({ length: 12 }, (_, i) => [97, 6 + i * 8] as [number, number]),
  ...Array.from({ length: 9 }, (_, i) => [94 - i * 11, 97.8] as [number, number]),
  ...Array.from({ length: 12 }, (_, i) => [3, 94 - i * 8] as [number, number]),
];

export function LightsDecor() {
  const total = BORDER_BULBS.length;
  return (
    <>
      {/* 뒤에 떠다니는 큰 빛망울 */}
      <span aria-hidden="true" className={`${LAYER} inset-0 overflow-hidden`}>
        {Array.from({ length: 9 }, (_, i) => {
          const size = 50 + ((i * 23) % 60);
          const c = ["255,190,110", "255,120,140", "140,200,255"][i % 3];
          return (
            <span
              key={i}
              className="absolute rounded-full"
              style={{
                left: `${(i * 37) % 90}%`,
                top: `${(i * 29 + 8) % 88}%`,
                width: size,
                height: size,
                background: `radial-gradient(circle, rgba(${c},0.32) 0%, rgba(${c},0.12) 45%, transparent 70%)`,
                animation: `pp-bokeh ${8 + (i % 4) * 2}s ease-in-out ${-i * 1.3}s infinite`,
              }}
            />
          );
        })}
      </span>
      {/* 테두리 전선 */}
      <span aria-hidden="true" className={`${LAYER} inset-[9px] rounded-[14px] border border-[#5a4a3a]`} />
      {/* 전구: 한 바퀴 돌며 차례로 밝아짐 */}
      {BORDER_BULBS.map(([x, y], i) => {
        const c = BULB_COLORS[i % 4];
        return (
          <span
            key={i}
            aria-hidden="true"
            className={`${LAYER} size-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full`}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              backgroundColor: c,
              boxShadow: `0 0 8px 2px ${c}`,
              animation: `pp-chase 2.4s linear ${(i / total) * 2.4 - 2.4}s infinite`,
            }}
          />
        );
      })}
      <Glitter count={10} color="#ffe3a8" />
    </>
  );
}

// ── 홀로그램 ──
function HoloDecor() {
  return (
    <>
      {/* 무지개빛 바탕: 넓은 그라데이션 판을 옆으로 천천히 옮겨서 색이 흐르게 함 */}
      <span aria-hidden="true" className={`${LAYER} inset-0 overflow-hidden`}>
        <span
          className="absolute inset-y-0 left-0 w-[300%]"
          style={{
            background:
              "linear-gradient(115deg, #ffd3ec 0%, #d4e4ff 12%, #d2fff0 24%, #fff4c4 36%, #ffd3ec 48%, #d4e4ff 60%, #d2fff0 72%, #fff4c4 84%, #ffd3ec 100%)",
            willChange: "transform",
            animation: "pp-holo 10s linear infinite",
          }}
        />
      </span>
      <Sheen color="rgba(255,255,255,0.55)" />
      {/* 은색 테두리 */}
      <span aria-hidden="true" className={`${LAYER} inset-3 rounded-[12px] border-[1.5px] border-white/80`} />
      <Glitter count={26} color="#ffffff" />
    </>
  );
}

// 움직임 정의 (시안이라 이 파일 안에 둡니다. 실제로 쓰게 되면 globals.css로 옮깁니다)
export const PP_KEYFRAMES = `
@keyframes pp-snow {
  0% { transform: translate3d(0, 0, 0); }
  100% { transform: translate3d(var(--drift), 520px, 0); }
}
@keyframes pp-twinkle {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.25; transform: scale(0.6); }
}
@keyframes pp-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}
@keyframes pp-sway {
  0%, 100% { transform: rotate(-1.2deg); }
  50% { transform: rotate(1.2deg); }
}
@keyframes pp-waddle {
  0%, 100% { transform: rotate(-5deg); }
  50% { transform: rotate(5deg); }
}
@keyframes pp-float {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-5px) scale(1.08); }
}
@keyframes pp-shoot {
  0% { opacity: 0; transform: translate3d(0, 0, 0) rotate(-24deg); }
  4% { opacity: 1; }
  14% { opacity: 0; transform: translate3d(140px, 62px, 0) rotate(-24deg); }
  100% { opacity: 0; transform: translate3d(140px, 62px, 0) rotate(-24deg); }
}
@keyframes pp-sheen {
  0% { transform: translateX(-120%); }
  60%, 100% { transform: translateX(420%); }
}
@keyframes pp-glint {
  0%, 100% { opacity: 0; transform: scale(0.2) rotate(0deg); }
  50% { opacity: 1; transform: scale(1) rotate(45deg); }
}
@keyframes pp-aurora {
  0%, 100% { transform: translate3d(-8%, 0, 0) skewY(-4deg) scaleY(1); }
  50% { transform: translate3d(8%, 12px, 0) skewY(4deg) scaleY(1.4); }
}
@keyframes pp-sweep {
  0% { transform: translateX(-120%); }
  55%, 100% { transform: translateX(260%); }
}
@keyframes pp-bokeh {
  0%, 100% { transform: translate3d(0, 0, 0); opacity: 0.7; }
  50% { transform: translate3d(10px, -18px, 0); opacity: 1; }
}
@keyframes pp-chase {
  0%, 100% { opacity: 0.35; transform: translate(-50%, -50%) scale(0.8); }
  15% { opacity: 1; transform: translate(-50%, -50%) scale(1.15); }
  40% { opacity: 0.35; transform: translate(-50%, -50%) scale(0.8); }
}
@keyframes pp-holo {
  0% { transform: translateX(0); }
  100% { transform: translateX(-50%); }
}
@keyframes pp-ring {
  0%, 100% { transform: rotate(-6deg); }
  50% { transform: rotate(6deg); }
}
`;

/** 편지지 안의 "눌러 보세요" 안내 글자 (편지지를 쓰는·읽는 사람의 화면 언어로) */
const TAP_HINTS = {
  shake: { ja: "ふってみて", ko: "흔들어 보세요", en: "Shake me" },
  open: { ja: "あけてみて", ko: "열어 보세요", en: "Open me" },
  ring: { ja: "ならしてみて", ko: "울려 보세요", en: "Ring me" },
} as const;

export function useTapHint(kind: keyof typeof TAP_HINTS) {
  return TAP_HINTS[kind][useContext(LocaleContext)];
}
