"use client";

// 유료 편지지 20종 (12.9): 이 파일 5종 + decor2.tsx 13종 + effects.tsx 2종(펭귄·일루미네이션)
// 실제 편지 쓰기·읽기 화면은 PaperDecor.tsx → PremiumDecor로, 생김새(색·여백)는 paperLook.ts → PREMIUM_LOOKS로 씁니다
//
// 실물 크리스마스 카드가 비싸게 팔리는 "장치"(금박·LED·오르골·스노우볼)를 디지털 이펙트로 옮겼습니다.
//  - santa     : 「サンタの夜空」 큰 보름달 앞을 산타 썰매가 날아 지나감 + 별 + 눈
//  - musicbox  : 「オルゴールツリー」 🔔를 누르면 징글벨 오르골이 흐르고, 박자에 맞춰 트리 전구가 깜빡임
//  - snowglobe : 「スノードーム」 누르거나 흔들면 유리구슬 속 눈보라가 휘몰아쳤다 가라앉음
//  - fireplace : 「暖炉の夜」 벽난로 불꽃이 일렁이고, 종이 전체에 따뜻한 불빛이 번짐
//  - wreath    : 「金箔リース」 빈티지 리스 + 금박 테두리, 금빛 광택이 훑고 지나감
//
// 💡 소리: 소리 파일 없이 브라우저의 소리 합성(Web Audio)으로 오르골 음색을 만듭니다. 누를 때만 소리가 납니다.
//    「징글벨」(1857년)은 저작권이 끝난 곡입니다.
// 💡 움직임은 transform·opacity만 바꿔서 가볍습니다.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PremiumPaperKey } from "@/lib/letters/papers";
import { useMessages } from "@/i18n/LocaleContext";
import { DECOR2, LOOK2, XMAS2_KEYFRAMES, type Xmas2Key } from "./decor2";
import { Glitter, LightsDecor, PenguinDecor, PP_KEYFRAMES, PREMIUM_LOOK, Sheen, Snowfall, useTapHint } from "./effects";

type Xmas1Key = "santa" | "musicbox" | "snowglobe" | "fireplace" | "wreath";
/** 유료 편지지 20종의 이름: 이 파일의 5종 + decor2.tsx의 13종 + 앞 견본에서 다듬어 온 2종(펭귄·일루미네이션) */
export type XmasKey = Xmas1Key | Xmas2Key | "penguin" | "lights";

const LINE_HEIGHT = 32;
const LAYER = "pointer-events-none absolute select-none";

export type PremiumLook = { background: CSSProperties; padding: string; ink: string; accentInk: string; line: string };
type Look = PremiumLook;

const LOOK1: Record<Xmas1Key, Look> = {
  santa: {
    background: { background: "linear-gradient(180deg, #0a1533 0%, #18295a 55%, #22376e 100%)" },
    padding: "214px 28px 30px",
    ink: "#f6ecd4",
    accentInk: "#ffd98a",
    line: "rgba(255,255,255,0.14)",
  },
  musicbox: {
    background: {
      backgroundColor: "#fbf3e4",
      backgroundImage: "radial-gradient(rgba(190,40,40,0.09) 1.5px, transparent 2px)",
      backgroundSize: "16px 16px",
    },
    padding: "222px 28px 30px",
    ink: "#3a2a22",
    accentInk: "#b3262a",
    line: "rgba(179,38,42,0.16)",
  },
  snowglobe: {
    background: { background: "linear-gradient(180deg, #e9eefc 0%, #f6f1fb 100%)" },
    padding: "236px 28px 30px",
    ink: "#2f3a66",
    accentInk: "#3b5bb5",
    line: "rgba(47,58,102,0.15)",
  },
  fireplace: {
    background: {
      background:
        "repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0 14px, transparent 14px 28px), linear-gradient(180deg, #4a1f1a 0%, #36160f 100%)",
    },
    padding: "222px 28px 30px",
    ink: "#fbe9d2",
    accentInk: "#ffc06a",
    line: "rgba(255,192,106,0.18)",
  },
  wreath: {
    background: { backgroundColor: "#fbf6ea" },
    padding: "208px 34px 40px",
    ink: "#3a2a22",
    accentInk: "#9b7a2a",
    line: "rgba(155,122,42,0.2)",
  },
};

const LOOK: Record<XmasKey, Look> = { ...LOOK1, ...LOOK2, penguin: PREMIUM_LOOK.penguin, lights: PREMIUM_LOOK.lights };

const DECOR: Record<XmasKey, () => ReactNode> = {
  santa: SantaDecor,
  musicbox: MusicBoxDecor,
  snowglobe: SnowGlobeDecor,
  fireplace: FireplaceDecor,
  wreath: WreathDecor,
  ...DECOR2,
  penguin: PenguinDecor,
  lights: LightsDecor,
};

/** 유료 편지지 20종의 생김새 (키 목록이 lib/letters/papers.ts의 PREMIUM_PAPER_KEYS와 다르면 타입 오류가 납니다) */
export const PREMIUM_LOOKS: Record<PremiumPaperKey, PremiumLook> = LOOK;

/** 실제 편지지 상자 안에 넣는 유료 편지지 장식 + 움직임 정의. 편지지 상자(relative, overflow-hidden)의 맨 앞에 둡니다 */
export function PremiumDecor({ paper }: { paper: PremiumPaperKey }) {
  const Decor = DECOR[paper];
  return (
    <>
      <style>{PP_KEYFRAMES + XMAS_KEYFRAMES + XMAS2_KEYFRAMES}</style>
      <Decor />
    </>
  );
}

export function XmasPaper({ paper, senderName, content }: { paper: XmasKey; senderName: string; content: string }) {
  const look = LOOK[paper];
  const Decor = DECOR[paper];
  // 서명은 화면 언어에 맞춥니다 (ゆいより / 지우 드림)
  const { letterFrom } = useMessages();
  return (
    <article
      className="relative flex min-h-[500px] w-full max-w-[340px] flex-col overflow-hidden rounded-[20px] shadow-[0_14px_40px_rgba(8,12,30,0.35)]"
      style={{ ...look.background, padding: look.padding, color: look.ink }}
    >
      <style>{PP_KEYFRAMES + XMAS_KEYFRAMES + XMAS2_KEYFRAMES}</style>
      <Decor />
      <p
        className="pointer-events-none relative flex-1 whitespace-pre-wrap break-words text-base"
        style={{
          lineHeight: `${LINE_HEIGHT}px`,
          backgroundImage: `repeating-linear-gradient(transparent 0 ${LINE_HEIGHT - 1}px, ${look.line} ${LINE_HEIGHT - 1}px ${LINE_HEIGHT}px)`,
        }}
      >
        {content}
      </p>
      <p className="pointer-events-none relative pt-3 text-right text-[15px] font-semibold" style={{ color: look.accentInk }}>
        {letterFrom.replace("{name}", senderName)}
      </p>
    </article>
  );
}

function Svg({ className, viewBox, children }: { className: string; viewBox: string; children: ReactNode }) {
  return (
    <svg aria-hidden="true" className={`${LAYER} ${className}`} viewBox={viewBox}>
      {children}
    </svg>
  );
}

// ── ① 산타의 밤하늘 ──
const STARS = [
  [20, 22], [54, 52], [88, 18], [118, 70], [226, 20], [262, 58], [300, 26], [320, 80], [36, 96], [300, 120],
] as const;

/** 산타 썰매와 루돌프 두 마리 (달 앞을 지날 때 그림자처럼 보이게 진한 남색 한 가지 색) */
function Sleigh() {
  const c = "#0e1838";
  const deer = (x: number) => (
    <g transform={`translate(${x} 0)`} stroke={c} strokeWidth="1.6" strokeLinecap="round" fill={c}>
      <ellipse cx="14" cy="20" rx="9" ry="4" stroke="none" />
      <path d="M21 18 L26 11" fill="none" />
      <circle cx="27" cy="10" r="3" stroke="none" />
      <path d="M27 7 L25 2 M26 4 L23 3 M28 7 L31 2 M30 4 L33 3" fill="none" strokeWidth="1.1" />
      <path d="M8 23 L5 30 M11 23 L12 30 M18 23 L16 30 M20 22 L23 29" fill="none" />
    </g>
  );
  return (
    <svg aria-hidden="true" viewBox="0 0 124 40" className="h-[40px] w-[124px]">
      {deer(0)}
      {deer(32)}
      <path d="M58 17 Q66 16 76 20" stroke={c} strokeWidth="1" fill="none" />
      <g fill={c}>
        {/* 썰매 몸통과 날 */}
        <path d="M78 30 L76 18 H92 L97 23 H110 L108 30 Z" />
        <path d="M72 33 Q75 37 82 36 H110 Q116 36 117 30" stroke={c} strokeWidth="1.8" fill="none" />
        {/* 산타: 머리·모자·몸 */}
        <circle cx="86" cy="12" r="4" />
        <path d="M82 10 L88 3 L91 9 Z" />
        <rect x="81" y="13" width="10" height="7" rx="3" />
        {/* 선물 자루 */}
        <circle cx="102" cy="17" r="6.5" />
      </g>
    </svg>
  );
}

function SantaDecor() {
  return (
    <>
      <Svg className="inset-x-0 top-0 h-[200px] w-full" viewBox="0 0 340 200">
        <defs>
          <radialGradient id="xs-moon">
            <stop offset="0.5" stopColor="#fff4d6" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff4d6" stopOpacity="0" />
          </radialGradient>
        </defs>
        {STARS.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i % 3 === 0 ? 1.8 : 1.2}
            fill="#fff8e0"
            style={{ animation: `pp-blink ${2 + (i % 4) * 0.6}s ease-in-out ${-i * 0.37}s infinite` }}
          />
        ))}
        <circle cx="170" cy="86" r="86" fill="url(#xs-moon)" />
        <circle cx="170" cy="86" r="56" fill="#fff4d6" />
        <circle cx="152" cy="72" r="8" fill="#efe2bf" />
        <circle cx="186" cy="102" r="11" fill="#efe2bf" />
        <circle cx="190" cy="66" r="5" fill="#efe2bf" />
        {/* 눈 덮인 지붕들 */}
        <g>
          <path d="M0 200 V160 L30 140 L60 160 V200 Z" fill="#0d1838" />
          <path d="M-2 162 L30 138 L62 162 L58 166 L30 145 L2 166 Z" fill="#f4f7fd" />
          <rect x="22" y="168" width="12" height="12" fill="#ffd27a" style={{ animation: "pp-blink 3s ease-in-out infinite" }} />
          <path d="M70 200 V150 L110 124 L150 150 V200 Z" fill="#12204a" />
          <path d="M66 152 L110 122 L154 152 L150 157 L110 130 L70 157 Z" fill="#f4f7fd" />
          <rect x="120" y="128" width="10" height="20" fill="#12204a" />
          <rect x="118" y="125" width="14" height="5" fill="#f4f7fd" />
          <rect x="88" y="162" width="12" height="14" fill="#ffd27a" />
          <rect x="118" y="162" width="12" height="14" fill="#ffd27a" style={{ animation: "pp-blink 4s ease-in-out -1s infinite" }} />
          <path d="M190 200 V164 L226 144 L262 164 V200 Z" fill="#0d1838" />
          <path d="M186 166 L226 142 L266 166 L262 170 L226 149 L190 170 Z" fill="#f4f7fd" />
          <rect x="218" y="172" width="14" height="12" fill="#ffd27a" />
          <path d="M270 200 V154 L305 134 L340 154 V200 Z" fill="#12204a" />
          <path d="M266 156 L305 132 L344 156 L340 160 L305 139 L270 160 Z" fill="#f4f7fd" />
          <rect x="296" y="166" width="12" height="14" fill="#ffd27a" style={{ animation: "pp-blink 3.4s ease-in-out -2s infinite" }} />
        </g>
      </Svg>
      {/* 썰매: 왼쪽 밖에서 달 앞을 지나 오른쪽 밖으로 (8초마다) */}
      <span aria-hidden="true" className={`${LAYER} left-0 top-[54px]`} style={{ animation: "xs-sleigh 8s linear 0.5s infinite" }}>
        <Sleigh />
      </span>
      <Snowfall count={16} color="#ffffff" opacity={0.75} />
    </>
  );
}

// ── ② 오르골 트리 ──
type Note = [freq: number, beats: number];
const E5 = 659.25, F5 = 698.46, G5 = 783.99, C5 = 523.25, D5 = 587.33;
/** 「징글벨」 후렴 (1857년, 저작권 만료) */
const JINGLE: Note[] = [
  [E5, 1], [E5, 1], [E5, 2], [E5, 1], [E5, 1], [E5, 2], [E5, 1], [G5, 1], [C5, 1.5], [D5, 0.5], [E5, 4],
  [F5, 1], [F5, 1], [F5, 1.5], [F5, 0.5], [F5, 1], [E5, 1], [E5, 1], [E5, 0.5], [E5, 0.5],
  [E5, 1], [D5, 1], [D5, 1], [E5, 1], [D5, 2], [G5, 2],
];
const BEAT = 0.26; // 한 박 길이(초)

/** 트리 전구 (a/b 두 무리가 번갈아 켜짐) */
const TREE_BULBS: [number, number, string, "a" | "b"][] = [
  [170, 52, "#ffd36b", "a"], [158, 70, "#ff6b6b", "b"], [184, 74, "#6bb8ff", "a"], [148, 92, "#ffd36b", "b"],
  [174, 96, "#ff6b6b", "a"], [194, 100, "#6be3a0", "b"], [138, 118, "#6bb8ff", "a"], [162, 120, "#ffd36b", "b"],
  [188, 124, "#ff6b6b", "a"], [206, 128, "#ffd36b", "b"], [130, 146, "#ff6b6b", "b"], [156, 148, "#6be3a0", "a"],
  [182, 150, "#6bb8ff", "b"], [208, 152, "#ffd36b", "a"],
];

function MusicBoxDecor() {
  const hint = useTapHint();
  const boxRef = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<{ ctx: AudioContext; timers: number[] } | null>(null);

  const stop = () => {
    const a = audio.current;
    if (a) {
      a.timers.forEach((t) => window.clearTimeout(t));
      void a.ctx.close();
      audio.current = null;
    }
    setPlaying(false);
  };

  // 화면을 떠나면 소리를 멈춥니다
  useEffect(() => () => {
    const a = audio.current;
    if (a) {
      a.timers.forEach((t) => window.clearTimeout(t));
      void a.ctx.close();
    }
  }, []);

  const play = () => {
    if (audio.current) return stop();
    const ctx = new AudioContext();
    const timers: number[] = [];
    let t = ctx.currentTime + 0.05;
    JINGLE.forEach(([freq, beats], i) => {
      // 오르골 음색: 맑은 기본음 + 높은 배음, 톡 치고 길게 사라짐
      [1, 2, 4].forEach((mult, k) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq * mult;
        const peak = [0.22, 0.07, 0.03][k];
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(peak, t + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 1.5);
      });
      // 음에 맞춰 전구 무리 a/b를 번갈아 밝힘 (화면 다시 그리기 없이 CSS 변수만 바꿈)
      const at = (t - ctx.currentTime) * 1000;
      timers.push(
        window.setTimeout(() => {
          boxRef.current?.style.setProperty("--a", i % 2 ? "0.25" : "1");
          boxRef.current?.style.setProperty("--b", i % 2 ? "1" : "0.25");
        }, at),
      );
      t += beats * BEAT;
    });
    timers.push(window.setTimeout(stop, (t - ctx.currentTime + 1.2) * 1000));
    audio.current = { ctx, timers };
    setPlaying(true);
  };

  return (
    <>
      <span ref={boxRef} aria-hidden="true" className={`${LAYER} inset-x-0 top-0 h-[210px]`} style={{ ["--a" as string]: 1, ["--b" as string]: 1 }}>
        <svg viewBox="0 0 340 210" className="size-full">
          <defs>
            <radialGradient id="xm-glow">
              <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.7" />
              <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="170" cy="110" r="100" fill="url(#xm-glow)" />
          {/* 트리 */}
          <path d="M170 30 L198 74 H186 L210 112 H194 L222 156 H118 L146 112 H130 L154 74 H142 Z" fill="#2f6b4a" />
          <path d="M150 74 Q170 86 192 74 M136 112 Q170 126 206 112" stroke="#f2d27a" strokeWidth="1.6" fill="none" opacity="0.8" />
          <rect x="162" y="156" width="16" height="14" fill="#6b4630" />
          {/* 별 */}
          <path
            d="M170 14 l4.5 9.5 10.4 1 -7.8 7 2.3 10.2 -9.4-5.4 -9.4 5.4 2.3-10.2 -7.8-7 10.4-1z"
            fill="#ffd36b"
            style={{ animation: "pp-blink 2.2s ease-in-out infinite" }}
          />
          {/* 전구 */}
          {TREE_BULBS.map(([x, y, c, g], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="3.6"
              fill={c}
              className={playing ? "" : "xm-idle"}
              style={{
                opacity: playing ? `var(--${g})` : undefined,
                animationDelay: `${-i * 0.23}s`,
                filter: `drop-shadow(0 0 3px ${c})`,
                transition: "opacity 80ms",
              }}
            />
          ))}
          {/* 선물 상자들 */}
          <g>
            <rect x="104" y="162" width="34" height="28" rx="2" fill="#c0262b" />
            <rect x="118" y="162" width="6" height="28" fill="#f2d27a" />
            <path d="M121 162 c-8 -10 -16 -2 -6 0 M121 162 c8 -10 16 -2 6 0" stroke="#f2d27a" strokeWidth="2" fill="none" />
            <rect x="196" y="168" width="40" height="22" rx="2" fill="#2f6b9a" />
            <rect x="213" y="168" width="6" height="22" fill="#fff" />
            <rect x="148" y="174" width="22" height="16" rx="2" fill="#3f8f5a" />
            <rect x="156" y="174" width="5" height="16" fill="#c0262b" />
          </g>
          <path d="M60 190 H280" stroke="#e8d8bc" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </span>
      {/* 트리 그림 전체가 오르골 스위치 (12.9: 따로 떠 있던 흰 동그라미 🔔 버튼 대신, 다른 편지지처럼 그림을 눌러서 울림) */}
      <button
        type="button"
        onClick={play}
        aria-label={playing ? "オルゴールを止める" : "オルゴールを鳴らす"}
        className="absolute inset-x-0 top-0 z-10 h-[200px]"
      />
      <p aria-hidden="true" className={`${LAYER} inset-x-0 top-[198px] text-center text-[11px] tracking-[0.15em]`} style={{ color: "#b0904a" }}>
        {playing ? "♪ ♫ ♪" : hint}
      </p>
      <Glitter count={12} color="#e8b94a" />
    </>
  );
}

// ── ③ 스노우볼 ──
const GLOBE_FLAKES = Array.from({ length: 26 }, (_, i) => ({
  x: 18 + ((i * 37) % 64),
  y: 14 + ((i * 23) % 60),
  size: 2.5 + ((i * 7) % 3),
  dur: 5 + ((i * 11) % 5),
  delay: -((i * 13) % 9),
  turn: (i % 2 ? 1 : -1) * (180 + ((i * 41) % 180)),
}));

function SnowGlobeDecor() {
  const hint = useTapHint();
  const [storm, setStorm] = useState(0);
  const lastShake = useRef(0);

  // 흔들기: 휴대폰을 세게 흔들면(가속도) 눈보라. 지원하지 않는 기기는 누르기만으로 됩니다
  useEffect(() => {
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      const power = Math.abs(a.x) + Math.abs(a.y) + Math.abs(a.z - 9.8);
      const now = performance.now();
      if (power > 22 && now - lastShake.current > 1200) {
        lastShake.current = now;
        setStorm((n) => n + 1);
      }
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setStorm((n) => n + 1)}
        aria-label="スノードームを振る"
        className="absolute left-1/2 top-3 z-10 h-[214px] w-[200px] -translate-x-1/2"
      >
        {/* key가 바뀌면 다시 그려져서 흔들림·눈보라 움직임이 처음부터 다시 시작됩니다 */}
        <span key={storm} className="absolute inset-0" style={{ animation: storm ? "xg-shake 0.6s ease-in-out" : undefined }}>
          {/* 유리구슬 */}
          <span className="absolute left-[10px] top-0 size-[180px] overflow-hidden rounded-full" style={{ background: "radial-gradient(circle at 50% 30%, #3a5aa8 0%, #22397a 70%)" }}>
            <svg viewBox="0 0 180 180" className="absolute inset-0 size-full">
              <path d="M0 132 C40 118 80 124 120 128 C150 130 170 124 180 126 V180 H0 Z" fill="#f4f7fd" />
              {/* 작은 집 */}
              <rect x="56" y="100" width="40" height="30" fill="#b3463a" />
              <path d="M50 102 L76 80 L102 102 Z" fill="#f4f7fd" />
              <rect x="70" y="110" width="12" height="10" fill="#ffd27a" style={{ animation: "pp-blink 2.6s ease-in-out infinite" }} />
              {/* 트리 */}
              <path d="M126 68 L142 98 H134 L148 124 H104 L118 98 H110 Z" fill="#2f6b4a" />
              <circle cx="126" cy="66" r="3" fill="#ffd36b" />
              <circle cx="120" cy="104" r="2.4" fill="#ff6b6b" />
              <circle cx="132" cy="112" r="2.4" fill="#ffd36b" />
            </svg>
            {/* 구슬 속 눈: 평소에는 천천히 내리고, 흔들면 휘몰아침 */}
            {GLOBE_FLAKES.map((f, i) => (
              <span
                key={i}
                className="absolute rounded-full bg-white"
                style={{
                  left: `${f.x}%`,
                  top: `${f.y}%`,
                  width: f.size,
                  height: f.size,
                  ["--turn" as string]: `${f.turn}deg`,
                  animation: storm
                    ? `xg-swirl 2.6s cubic-bezier(0.2,0.7,0.3,1) ${-(i % 5) * 0.05}s both, xg-fall ${f.dur}s linear 2.6s infinite`
                    : `xg-fall ${f.dur}s linear ${f.delay}s infinite`,
                }}
              />
            ))}
            {/* 유리 반사광 */}
            <span className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle at 30% 22%, rgba(255,255,255,0.55) 0 8%, transparent 26%), radial-gradient(circle at 50% 50%, transparent 62%, rgba(255,255,255,0.35) 72%, transparent 74%)" }} />
          </span>
          {/* 받침대 */}
          <span className="absolute left-[38px] top-[166px] h-[40px] w-[124px] rounded-b-[18px] rounded-t-[8px]" style={{ background: "linear-gradient(180deg, #e1b65c 0%, #a87a2e 100%)" }} />
          <span className="absolute left-[50px] top-[180px] h-[3px] w-[100px] rounded-full bg-[#fff1c2]/60" />
        </span>
      </button>
      <p aria-hidden="true" className={`${LAYER} inset-x-0 top-[216px] text-center text-[11px] tracking-[0.15em]`} style={{ color: "#7a88b8" }}>
        {hint}
      </p>
      <Glitter count={14} color="#b8c6f0" />
    </>
  );
}

// ── ④ 벽난로의 밤 ──
function FireplaceDecor() {
  return (
    <>
      {/* 종이 전체에 번지는 따뜻한 불빛 (일렁임) */}
      <span
        aria-hidden="true"
        className={`${LAYER} inset-0`}
        style={{
          background: "radial-gradient(90% 55% at 50% 30%, rgba(255,150,60,0.35) 0%, rgba(255,120,40,0.1) 50%, transparent 75%)",
          animation: "xf-glow 1.6s ease-in-out infinite",
        }}
      />
      <Svg className="inset-x-0 top-0 h-[210px] w-full" viewBox="0 0 340 210">
        {/* 벽난로 몸체 (벽돌). 엇갈린 벽돌이 몸체 밖으로 삐져나오지 않게 몸체 모양으로 자름 */}
        <defs>
          <clipPath id="xf-body">
            <rect x="70" y="60" width="200" height="140" />
          </clipPath>
        </defs>
        <rect x="70" y="60" width="200" height="140" fill="#8a3b2e" />
        <g clipPath="url(#xf-body)">
        {Array.from({ length: 6 }, (_, r) =>
          Array.from({ length: 6 }, (_, c) => (
            <rect key={`${r}-${c}`} x={70 + c * 34 + (r % 2 ? 17 : 0) - 17} y={60 + r * 23} width="32" height="21" fill="#9c4636" opacity="0.6" />
          )),
        )}
        </g>
        <rect x="70" y="60" width="200" height="140" fill="none" stroke="#5a221a" strokeWidth="2" />
        {/* 선반 */}
        <rect x="56" y="48" width="228" height="16" rx="3" fill="#5e3622" />
        {/* 불 넣는 구멍 */}
        <path d="M110 200 V140 Q110 104 170 104 Q230 104 230 140 V200 Z" fill="#1c0c08" />
        {/* 장작 */}
        <rect x="132" y="184" width="76" height="10" rx="5" fill="#6b4630" />
        <rect x="140" y="176" width="60" height="10" rx="5" fill="#5a3a26" transform="rotate(-8 170 181)" />
        {/* 불꽃 세 겹: 각자 다른 빠르기로 일렁임 */}
        <g style={{ animation: "xf-flame 0.9s ease-in-out infinite", transformOrigin: "170px 184px" }}>
          <path d="M138 184 C132 160 150 150 148 128 C162 140 160 120 170 108 C176 126 194 132 190 150 C200 146 204 166 202 184 Z" fill="#ff7a22" />
        </g>
        <g style={{ animation: "xf-flame 0.7s ease-in-out -0.3s infinite", transformOrigin: "170px 184px" }}>
          <path d="M148 184 C144 166 158 160 158 142 C168 152 168 136 174 128 C178 144 190 150 186 164 C192 164 194 174 192 184 Z" fill="#ffb02e" />
        </g>
        <g style={{ animation: "xf-flame 0.55s ease-in-out -0.1s infinite", transformOrigin: "170px 184px" }}>
          <path d="M158 184 C156 172 166 166 166 156 C172 162 174 154 178 148 C180 160 186 166 184 184 Z" fill="#fff0a0" />
        </g>
        {/* 양말 세 개 (살짝 흔들림) */}
        {[
          [96, "#c0262b", 0],
          [170, "#2f6b4a", -0.6],
          [244, "#c0262b", -1.2],
        ].map(([x, color, delay], i) => (
          <g key={i} style={{ animation: `pp-sway 2.6s ease-in-out ${delay}s infinite`, transformOrigin: `${x}px 60px` }}>
            <path d={`M${Number(x) - 10} 60 V92 Q${Number(x) - 10} 104 ${Number(x) + 2} 104 H${Number(x) + 14} Q${Number(x) + 22} 104 ${Number(x) + 20} 96 Q${Number(x) + 18} 90 ${Number(x) + 8} 90 V60 Z`} fill={String(color)} />
            <rect x={Number(x) - 13} y="58" width="24" height="10" rx="3" fill="#fbf6ea" />
          </g>
        ))}
        {/* 선반 위 촛불 둘 */}
        {[78, 262].map((x, i) => (
          <g key={x}>
            <rect x={x - 4} y="30" width="8" height="18" rx="1" fill="#fbf6ea" />
            <ellipse cx={x} cy="25" rx="3.4" ry="6" fill="#ffc23a" style={{ animation: `xf-flame 0.8s ease-in-out ${-i * 0.4}s infinite`, transformOrigin: `${x}px 30px` }} />
          </g>
        ))}
      </Svg>
      {/* 불티: 위로 날아오르는 작은 불씨 */}
      <span aria-hidden="true" className={`${LAYER} left-[110px] top-[90px] h-[100px] w-[120px]`}>
        {Array.from({ length: 8 }, (_, i) => (
          <span
            key={i}
            className="absolute bottom-0 size-[3px] rounded-full bg-[#ffd27a]"
            style={{ left: `${15 + ((i * 29) % 70)}%`, animation: `xf-ember ${1.6 + (i % 3) * 0.5}s ease-out ${-i * 0.35}s infinite` }}
          />
        ))}
      </span>
    </>
  );
}

// ── ⑤ 금박 리스 ──
function WreathDecor() {
  const leaves = Array.from({ length: 28 }, (_, i) => i * (360 / 28));
  return (
    <>
      <svg aria-hidden="true" className="absolute size-0">
        <defs>
          <linearGradient id="xw-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#b8893a" />
            <stop offset="0.45" stopColor="#f6e1a6" />
            <stop offset="0.6" stopColor="#d8b25c" />
            <stop offset="1" stopColor="#a87a2e" />
          </linearGradient>
        </defs>
      </svg>
      {/* 금박 두 줄 테두리 */}
      <span aria-hidden="true" className={`${LAYER} inset-3 rounded-[12px] border-[1.5px] border-[#c9a04e]`} />
      <span aria-hidden="true" className={`${LAYER} inset-[18px] rounded-[9px] border border-[#c9a04e]/50`} />
      {/* 리스 */}
      <Svg className="left-1/2 top-6 h-[150px] w-[150px] -translate-x-1/2" viewBox="0 0 150 150">
        <circle cx="75" cy="75" r="50" fill="none" stroke="url(#xw-gold)" strokeWidth="2" />
        {leaves.map((deg, i) => (
          <g key={i} transform={`rotate(${deg} 75 75)`}>
            <ellipse cx="75" cy="27" rx="7" ry="14" fill={i % 2 ? "#2f6b4a" : "#3f8a5c"} transform={`rotate(${i % 2 ? 40 : -40} 75 27)`} />
          </g>
        ))}
        {leaves.filter((_, i) => i % 3 === 0).map((deg, i) => (
          <g key={`b${i}`} transform={`rotate(${deg + 6} 75 75)`}>
            <circle cx="75" cy="25" r="4" fill="#c0262b" />
            <circle cx="80" cy="30" r="3.4" fill="#d6333a" />
          </g>
        ))}
        {/* 금 방울 */}
        {[30, 150, 260].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 75 75)`}>
            <circle cx="75" cy="27" r="5" fill="url(#xw-gold)" />
          </g>
        ))}
        {/* 리본 */}
        <g transform="translate(75 122)">
          <path d="M0 0 C-14 -14 -30 -6 -20 4 C-14 8 0 0 0 0 Z" fill="#b3263a" />
          <path d="M0 0 C14 -14 30 -6 20 4 C14 8 0 0 0 0 Z" fill="#b3263a" />
          <path d="M-2 2 L-12 22 L-6 20 L-3 26 L1 4 Z" fill="#9a1f30" />
          <path d="M2 2 L12 22 L6 20 L3 26 L-1 4 Z" fill="#9a1f30" />
          <circle r="4.5" fill="#d6333a" />
        </g>
      </Svg>
      <p
        aria-hidden="true"
        className={`${LAYER} inset-x-0 top-[168px] text-center text-[20px] italic`}
        style={{ color: "#a8812f", fontFamily: "Georgia, 'Times New Roman', serif" }}
      >
        Merry Christmas
      </p>
      <Sheen color="rgba(255,236,170,0.35)" />
      <Glitter count={16} color="#d8b25c" />
    </>
  );
}

const XMAS_KEYFRAMES = `
@keyframes xs-sleigh {
  0% { transform: translate3d(-140px, 30px, 0) rotate(-6deg); }
  55% { transform: translate3d(360px, -20px, 0) rotate(-6deg); }
  100% { transform: translate3d(360px, -20px, 0) rotate(-6deg); }
}
.xm-idle { animation: pp-blink 1.6s ease-in-out infinite; }
@keyframes xg-fall {
  0% { transform: translate3d(0, -30px, 0); opacity: 0; }
  10% { opacity: 1; }
  100% { transform: translate3d(6px, 140px, 0); opacity: 0.9; }
}
@keyframes xg-swirl {
  0% { transform: rotate(0deg) translateX(40px) rotate(0deg); opacity: 1; }
  100% { transform: rotate(var(--turn)) translateX(6px) rotate(calc(var(--turn) * -1)) translateY(60px); opacity: 0; }
}
@keyframes xg-shake {
  0%, 100% { transform: rotate(0deg); }
  20% { transform: rotate(-7deg); }
  45% { transform: rotate(6deg); }
  70% { transform: rotate(-3deg); }
}
@keyframes xf-glow {
  0%, 100% { opacity: 0.85; }
  30% { opacity: 1; }
  60% { opacity: 0.7; }
}
@keyframes xf-flame {
  0%, 100% { transform: scale(1, 1) skewX(0deg); }
  33% { transform: scale(0.95, 1.08) skewX(2deg); }
  66% { transform: scale(1.04, 0.94) skewX(-2deg); }
}
@keyframes xf-ember {
  0% { transform: translate3d(0, 0, 0); opacity: 1; }
  100% { transform: translate3d(10px, -90px, 0); opacity: 0; }
}
`;
