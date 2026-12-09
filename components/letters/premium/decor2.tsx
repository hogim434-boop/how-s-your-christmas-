"use client";

// 유료 편지지 견본 3차: 크리스마스 편지지 13종의 그림과 이펙트 (12.9, 시안 단계)
// 생김새(바탕·글자 색)는 LOOK2, 그림은 DECOR2에 있고, papers.tsx가 함께 씁니다.
//
// 💡 이펙트는 모두 transform·opacity 움직임이라 가볍습니다.
// 💡 누르는 이펙트(눈사람·선물·종)는 key를 바꿔서 움직임을 처음부터 다시 시작하는 방식입니다.
// 💡 SVG 안 그라데이션 이름(id)은 편지지마다 앞글자를 달리해서 서로 겹치지 않게 했습니다.

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Aurora, Glitter, Sheen, Snowfall, useTapHint } from "./effects";

export type Xmas2Key =
  | "gingerbread"
  | "candycane"
  | "snowman"
  | "reindeer"
  | "presents"
  | "auroraforest"
  | "ornaments"
  | "poinsettia"
  | "bells"
  | "cocoa"
  | "polarbear"
  | "crystal"
  | "candles";

type Look = { background: CSSProperties; padding: string; ink: string; accentInk: string; line: string };

const TOP = "214px 28px 30px";

export const LOOK2: Record<Xmas2Key, Look> = {
  gingerbread: {
    background: {
      backgroundColor: "#f7ecdb",
      backgroundImage: "radial-gradient(rgba(255,255,255,0.95) 2px, transparent 2.5px)",
      backgroundSize: "22px 22px",
    },
    padding: TOP,
    ink: "#5a3a22",
    accentInk: "#c0392b",
    line: "rgba(90,58,34,0.16)",
  },
  candycane: {
    background: { backgroundColor: "#fffafa" },
    padding: "200px 36px 40px",
    ink: "#6e1c1c",
    accentInk: "#c0262b",
    line: "rgba(192,38,43,0.16)",
  },
  snowman: {
    background: { background: "linear-gradient(180deg, #cfe3f7 0%, #eef5fc 60%, #f8fbfe 100%)" },
    padding: TOP,
    ink: "#2d4766",
    accentInk: "#d0453b",
    line: "rgba(45,71,102,0.15)",
  },
  reindeer: {
    background: {
      backgroundColor: "#f3ead9",
      backgroundImage:
        "linear-gradient(90deg, rgba(47,107,74,0.08) 50%, transparent 50%), linear-gradient(rgba(47,107,74,0.08) 50%, transparent 50%)",
      backgroundSize: "28px 28px",
    },
    padding: TOP,
    ink: "#4a3020",
    accentInk: "#b3262a",
    line: "rgba(74,48,32,0.15)",
  },
  presents: {
    background: {
      backgroundColor: "#a8222b",
      backgroundImage: "radial-gradient(rgba(255,255,255,0.14) 3px, transparent 3.5px)",
      backgroundSize: "26px 26px",
    },
    padding: TOP,
    ink: "#fff3e6",
    accentInk: "#ffd36b",
    line: "rgba(255,243,230,0.2)",
  },
  auroraforest: {
    background: { background: "linear-gradient(180deg, #06122a 0%, #0c2340 55%, #12325a 100%)" },
    padding: TOP,
    ink: "#e8f4f2",
    accentInk: "#8ff0c8",
    line: "rgba(255,255,255,0.13)",
  },
  ornaments: {
    background: { background: "linear-gradient(180deg, #fbf4e6 0%, #f6ead2 100%)" },
    padding: TOP,
    ink: "#3a2a22",
    accentInk: "#9b2a3a",
    line: "rgba(58,42,34,0.14)",
  },
  poinsettia: {
    background: { background: "radial-gradient(120% 80% at 50% 25%, #a8202e 0%, #7a1220 60%, #520b16 100%)" },
    padding: TOP,
    ink: "#fbead6",
    accentInk: "#f1cf7a",
    line: "rgba(241,207,122,0.22)",
  },
  bells: {
    background: { background: "radial-gradient(120% 80% at 50% 25%, #2a6e4c 0%, #1a4d34 60%, #103522 100%)" },
    padding: TOP,
    ink: "#f6ecd4",
    accentInk: "#f1cf7a",
    line: "rgba(241,207,122,0.2)",
  },
  cocoa: {
    background: {
      backgroundColor: "#fff8f2",
      backgroundImage:
        "linear-gradient(90deg, rgba(192,38,43,0.12) 50%, transparent 50%), linear-gradient(rgba(192,38,43,0.12) 50%, transparent 50%)",
      backgroundSize: "24px 24px",
    },
    padding: TOP,
    ink: "#5a2a1a",
    accentInk: "#b3262a",
    line: "rgba(90,42,26,0.16)",
  },
  polarbear: {
    background: { background: "linear-gradient(180deg, #0f2a44 0%, #1e4a6a 60%, #2f6585 100%)" },
    padding: TOP,
    ink: "#eef6fb",
    accentInk: "#ffd98a",
    line: "rgba(255,255,255,0.14)",
  },
  crystal: {
    background: { background: "radial-gradient(120% 90% at 50% 20%, #ffffff 0%, #e4effa 55%, #cddff2 100%)" },
    padding: "196px 30px 34px",
    ink: "#2a4a6a",
    accentInk: "#3a76b0",
    line: "rgba(42,74,106,0.15)",
  },
  candles: {
    background: { background: "radial-gradient(120% 80% at 50% 25%, #1f3a2c 0%, #142a1f 60%, #0c1c14 100%)" },
    padding: TOP,
    ink: "#f6ecd4",
    accentInk: "#ffcf7a",
    line: "rgba(255,207,122,0.18)",
  },
};

const LAYER = "pointer-events-none absolute select-none";

function Art({ children, h = 200 }: { children: ReactNode; h?: number }) {
  return (
    <svg aria-hidden="true" className={`${LAYER} inset-x-0 top-0 w-full`} style={{ height: h }} viewBox={`0 0 340 ${h}`}>
      {children}
    </svg>
  );
}

/** 누르는 그림 부분 (투명 버튼): 본문 글자는 눌리지 않고 그림만 반응합니다 */
function TapArea({ label, onTap, children }: { label: string; onTap: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onTap} className="absolute inset-x-0 top-0 z-10 h-[200px]">
      {children}
    </button>
  );
}

/** 색종이 터짐: key가 바뀔 때마다 한 번 터집니다 */
function Confetti({ burst, x, y }: { burst: number; x: string; y: string }) {
  if (!burst) return null;
  const colors = ["#ffd36b", "#ff6b6b", "#6be3a0", "#6bb8ff", "#ffffff", "#ff9fd0"];
  return (
    <span key={burst} aria-hidden="true" className={`${LAYER}`} style={{ left: x, top: y }}>
      {Array.from({ length: 26 }, (_, i) => {
        const angle = (i / 26) * Math.PI * 2;
        const dist = 60 + ((i * 37) % 70);
        return (
          <span
            key={i}
            className="absolute size-[7px]"
            style={{
              backgroundColor: colors[i % colors.length],
              borderRadius: i % 3 ? 1 : 9,
              ["--dx" as string]: `${Math.cos(angle) * dist}px`,
              ["--dy" as string]: `${Math.sin(angle) * dist - 30}px`,
              ["--rot" as string]: `${(i * 97) % 720}deg`,
              animation: "x2-burst 1.3s cubic-bezier(0.15,0.7,0.3,1) both",
            }}
          />
        );
      })}
    </span>
  );
}

/** 종소리 (소리 합성): 맑은 금속음 몇 겹 */
function ringBell(ctxRef: { current: AudioContext | null }) {
  const ctx = ctxRef.current ?? new AudioContext();
  ctxRef.current = ctx;
  const t = ctx.currentTime + 0.02;
  [
    [1318.5, 0.18],
    [1318.5 * 2.76, 0.05],
    [1318.5 * 5.4, 0.02],
    [987.8, 0.12],
  ].forEach(([freq, peak], i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = t + (i === 3 ? 0.18 : 0);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.8);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 1.9);
  });
}

// ── 6 진저브레드 ──
function Sprinkles() {
  const colors = ["#ff6b6b", "#ffd36b", "#6be3a0", "#6bb8ff", "#ff9fd0"];
  return (
    <span aria-hidden="true" className={`${LAYER} inset-0 overflow-hidden`}>
      {Array.from({ length: 20 }, (_, i) => (
        <span
          key={i}
          className="absolute -top-2 h-[3px] w-[9px] rounded-full"
          style={{
            left: `${(i * 43) % 100}%`,
            backgroundColor: colors[i % 5],
            ["--drift" as string]: `${((i % 3) - 1) * 12}px`,
            ["--spin" as string]: `${(i % 2 ? 1 : -1) * 540}deg`,
            animation: `x2-sprinkle ${6 + ((i * 7) % 5)}s linear ${-((i * 11) % 9)}s infinite`,
          }}
        />
      ))}
    </span>
  );
}

function GingerbreadDecor() {
  return (
    <>
      <Art>
        {/* 과자집 */}
        <g transform="translate(150 40)">
          <rect x="0" y="60" width="120" height="90" fill="#b5743f" />
          <path d="M-14 66 L60 6 L134 66 Z" fill="#9a5a2e" />
          <path d="M-14 66 Q-4 76 6 66 Q16 76 26 66 Q36 76 46 66 Q56 76 66 66 Q76 76 86 66 Q96 76 106 66 Q116 76 126 66 Q131 72 134 66" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <path d="M60 6 L-14 66 M60 6 L134 66" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <rect x="46" y="100" width="28" height="50" rx="14" fill="#7a4a26" />
          <circle cx="68" cy="126" r="2.5" fill="#ffd36b" />
          <rect x="12" y="86" width="22" height="22" rx="3" fill="#ffd27a" style={{ animation: "pp-blink 3s ease-in-out infinite" }} />
          <rect x="86" y="86" width="22" height="22" rx="3" fill="#ffd27a" style={{ animation: "pp-blink 3.6s ease-in-out -1s infinite" }} />
          <path d="M12 97 H34 M23 86 V108 M86 97 H108 M97 86 V108" stroke="#fff" strokeWidth="2.5" />
          {[["#ff6b6b", 20, 40], ["#6be3a0", 44, 24], ["#ffd36b", 76, 24], ["#6bb8ff", 100, 40], ["#ff9fd0", 60, 46]].map(([c, x, y], i) => (
            <circle key={i} cx={Number(x)} cy={Number(y)} r="5" fill={String(c)} />
          ))}
          {/* 지붕 위 캔디 굴뚝 */}
          <rect x="92" y="10" width="14" height="30" fill="#fff" />
          <path d="M92 16 L106 12 M92 26 L106 22 M92 36 L106 32" stroke="#e23b3b" strokeWidth="4" />
        </g>
        {/* 쿠키맨 (오른팔을 흔듦) */}
        <g transform="translate(70 88)">
          <circle cx="30" cy="16" r="15" fill="#c98a4b" />
          <path d="M14 34 H46 L52 82 H38 L30 64 L22 82 H8 Z" fill="#c98a4b" />
          <path d="M14 36 L-2 56 L6 60 L18 46 Z" fill="#c98a4b" />
          <g style={{ animation: "x2-wave 1.2s ease-in-out infinite", transformOrigin: "46px 38px" }}>
            <path d="M44 36 L64 20 L68 28 L48 44 Z" fill="#c98a4b" />
          </g>
          <circle cx="25" cy="13" r="2.2" fill="#3a2a22" />
          <circle cx="35" cy="13" r="2.2" fill="#3a2a22" />
          <path d="M24 20 Q30 25 36 20" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="30" cy="46" r="3" fill="#ff6b6b" />
          <circle cx="30" cy="56" r="3" fill="#6be3a0" />
          <path d="M16 70 Q22 72 26 68 M34 68 Q38 72 44 70" stroke="#fff" strokeWidth="2" fill="none" />
        </g>
        <path d="M30 196 H310" stroke="#e8d2b0" strokeWidth="3" strokeLinecap="round" />
      </Art>
      <Sprinkles />
    </>
  );
}

// ── 7 캔디케인 ──
function CandyCaneDecor() {
  return (
    <>
      {/* 테두리 줄무늬: 넓은 줄무늬 판을 옆으로 움직이고 테두리 모양으로만 보이게 가림 */}
      <span
        aria-hidden="true"
        className={`${LAYER} inset-2 overflow-hidden rounded-[14px]`}
        style={{
          padding: 9,
          WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      >
        <span
          className="absolute inset-y-0 left-0 w-[calc(100%+34px)]"
          style={{
            background: "repeating-linear-gradient(-45deg, #d42a30 0 12px, #ffffff 12px 24px)",
            animation: "x2-stripe 1.6s linear infinite",
          }}
        />
      </span>
      <Art h={190}>
        {/* 엇갈린 캔디케인 둘 + 리본 */}
        <defs>
          <pattern id="cc-stripe" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="12" height="12" fill="#fff" />
            <rect width="6" height="12" fill="#d42a30" />
          </pattern>
        </defs>
        <g transform="translate(170 104) rotate(-22)">
          <path d="M-6 70 V-30 A22 22 0 0 1 38 -30 V-20" fill="none" stroke="#b81f25" strokeWidth="16" strokeLinecap="round" />
          <path d="M-6 70 V-30 A22 22 0 0 1 38 -30 V-20" fill="none" stroke="url(#cc-stripe)" strokeWidth="13" strokeLinecap="round" />
        </g>
        <g transform="translate(170 104) rotate(22) scale(-1 1)">
          <path d="M-6 70 V-30 A22 22 0 0 1 38 -30 V-20" fill="none" stroke="#b81f25" strokeWidth="16" strokeLinecap="round" />
          <path d="M-6 70 V-30 A22 22 0 0 1 38 -30 V-20" fill="none" stroke="url(#cc-stripe)" strokeWidth="13" strokeLinecap="round" />
        </g>
        <g transform="translate(170 120)">
          <path d="M0 0 C-16 -16 -34 -6 -22 6 C-14 10 0 0 0 0 Z" fill="#2f8a4a" />
          <path d="M0 0 C16 -16 34 -6 22 6 C14 10 0 0 0 0 Z" fill="#2f8a4a" />
          <path d="M-2 2 L-12 24 L-5 21 L-2 28 L2 4 Z" fill="#256e3b" />
          <path d="M2 2 L12 24 L5 21 L2 28 L-2 4 Z" fill="#256e3b" />
          <circle r="5" fill="#3aa35a" />
        </g>
        {/* 빙글빙글 박하사탕 */}
        {[
          [70, 136, 1],
          [270, 136, -1],
          [110, 56, -1],
          [232, 56, 1],
        ].map(([x, y, dir], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <g style={{ animation: `x2-spin ${4 + i}s linear infinite ${dir < 0 ? "reverse" : ""}` }}>
              <circle r="17" fill="#fff" stroke="#f1c4c4" />
              {Array.from({ length: 6 }, (_, k) => (
                <path key={k} d="M0 0 L0 -17 A17 17 0 0 1 14.7 -8.5 Z" fill="#d42a30" transform={`rotate(${k * 60})`} />
              ))}
              <circle r="4" fill="#fff" />
            </g>
          </g>
        ))}
      </Art>
      <Glitter count={10} color="#ffb3b3" />
    </>
  );
}

// ── 8 눈사람 (누르면 폴짝) ──
function SnowmanDecor() {
  const [hop, setHop] = useState(0);
  return (
    <>
      <Art>
        <path d="M0 168 C80 150 160 160 230 158 C280 156 320 150 340 154 V200 H0 Z" fill="#ffffff" />
        <path d="M40 120 L56 160 H24 Z M290 110 L310 160 H270 Z" fill="#7fa8c9" opacity="0.6" />
      </Art>
      <TapArea label="雪だるま" onTap={() => setHop((n) => n + 1)}>
        <span key={hop} className="absolute left-[calc(50%-70px)] top-[18px] h-[160px] w-[140px]" style={{ animation: hop ? "x2-hop 0.7s cubic-bezier(0.3,0.7,0.4,1)" : undefined }}>
          <svg viewBox="0 0 140 160" className="size-full" aria-hidden="true">
            <circle cx="70" cy="118" r="38" fill="#fff" stroke="#d6e5f3" strokeWidth="2" />
            <circle cx="70" cy="62" r="28" fill="#fff" stroke="#d6e5f3" strokeWidth="2" />
            {/* 모자 */}
            <rect x="46" y="30" width="48" height="7" rx="2" fill="#2b3448" />
            <rect x="54" y="6" width="32" height="26" rx="2" fill="#2b3448" />
            <rect x="54" y="24" width="32" height="5" fill="#d0453b" />
            {/* 얼굴 */}
            <circle cx="61" cy="56" r="3" fill="#2b3448" />
            <circle cx="79" cy="56" r="3" fill="#2b3448" />
            <path d="M70 62 L88 66 L70 68 Z" fill="#f08a2c" />
            <circle cx="56" cy="66" r="4" fill="#ffb3c0" opacity="0.7" />
            <circle cx="84" cy="66" r="4" fill="#ffb3c0" opacity="0.7" />
            {/* 목도리 (끝자락이 펄럭) */}
            <rect x="44" y="82" width="52" height="10" rx="5" fill="#d0453b" />
            <g style={{ animation: "pp-sway 1.4s ease-in-out infinite", transformOrigin: "84px 88px" }}>
              <rect x="80" y="86" width="11" height="28" rx="4" fill="#d0453b" />
              <path d="M80 110 H91" stroke="#fff" strokeWidth="2" />
            </g>
            {/* 단추 */}
            <circle cx="70" cy="106" r="3.4" fill="#2b3448" />
            <circle cx="70" cy="122" r="3.4" fill="#2b3448" />
            {/* 나뭇가지 팔: 오른팔이 흔들림 */}
            <path d="M42 104 L12 86 M22 92 L16 80" stroke="#6b4630" strokeWidth="3.5" strokeLinecap="round" />
            <g style={{ animation: "x2-wave 1.4s ease-in-out infinite", transformOrigin: "98px 104px" }}>
              <path d="M98 104 L128 86 M118 92 L124 80" stroke="#6b4630" strokeWidth="3.5" strokeLinecap="round" />
            </g>
          </svg>
        </span>
        {/* 뛰고 내려앉을 때 날리는 눈가루 */}
        {hop > 0 && (
          <span key={`p${hop}`} aria-hidden="true" className={`${LAYER} left-1/2 top-[172px]`}>
            {Array.from({ length: 10 }, (_, i) => (
              <span
                key={i}
                className="absolute size-[5px] rounded-full bg-white"
                style={{
                  ["--dx" as string]: `${(i - 4.5) * 12}px`,
                  ["--dy" as string]: `${-14 - (i % 3) * 8}px`,
                  ["--rot" as string]: "0deg",
                  animation: "x2-burst 0.9s ease-out 0.5s both",
                }}
              />
            ))}
          </span>
        )}
      </TapArea>
      <Snowfall count={18} color="#ffffff" opacity={0.95} />
    </>
  );
}

// ── 9 루돌프 ──
function ReindeerDecor() {
  return (
    <>
      <Art>
        <defs>
          <radialGradient id="rd-nose">
            <stop offset="0" stopColor="#ff4040" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ff4040" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* 뿔 */}
        <g stroke="#8a5a3a" strokeWidth="7" strokeLinecap="round" fill="none">
          <path d="M138 70 C120 50 112 34 116 14 M122 46 C108 44 98 36 94 26 M118 30 C110 24 108 16 110 8" />
          <path d="M202 70 C220 50 228 34 224 14 M218 46 C232 44 242 36 246 26 M222 30 C230 24 232 16 230 8" />
        </g>
        {/* 귀 */}
        <ellipse cx="118" cy="84" rx="18" ry="9" fill="#a8703f" transform="rotate(-24 118 84)" />
        <ellipse cx="222" cy="84" rx="18" ry="9" fill="#a8703f" transform="rotate(24 222 84)" />
        {/* 얼굴 */}
        <ellipse cx="170" cy="100" rx="44" ry="48" fill="#a8703f" />
        <ellipse cx="170" cy="128" rx="30" ry="22" fill="#d9a877" />
        <circle cx="154" cy="92" r="5.5" fill="#2b1d14" />
        <circle cx="186" cy="92" r="5.5" fill="#2b1d14" />
        <circle cx="156" cy="90" r="1.8" fill="#fff" />
        <circle cx="188" cy="90" r="1.8" fill="#fff" />
        <circle cx="142" cy="110" r="6" fill="#ff9fa8" opacity="0.5" />
        <circle cx="198" cy="110" r="6" fill="#ff9fa8" opacity="0.5" />
        <path d="M162 140 Q170 146 178 140" stroke="#5a3a22" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        {/* 빨간 코: 반짝반짝 빛남 */}
        <circle cx="170" cy="120" r="30" fill="url(#rd-nose)" style={{ animation: "x2-nose 1.2s ease-in-out infinite", transformOrigin: "170px 120px" }} />
        <circle cx="170" cy="120" r="11" fill="#e8262b" />
        <circle cx="166" cy="116" r="3.4" fill="#ff9b9b" />
        {/* 목걸이 방울 */}
        <path d="M134 156 Q170 172 206 156" stroke="#2f6b4a" strokeWidth="6" fill="none" strokeLinecap="round" />
        <g style={{ animation: "pp-ring 0.9s ease-in-out infinite", transformOrigin: "170px 164px" }}>
          <circle cx="170" cy="174" r="9" fill="#e6c36f" />
          <path d="M163 174 H177" stroke="#a87a2e" strokeWidth="1.6" />
          <circle cx="170" cy="178" r="1.8" fill="#7a5a1e" />
        </g>
      </Art>
      <Snowfall count={14} color="#ffffff" opacity={0.9} />
      <Glitter count={8} color="#e6c36f" />
    </>
  );
}

// ── 10 선물 (누르면 뚜껑이 열리며 색종이) ──
function PresentsDecor() {
  const hint = useTapHint("open");
  const [burst, setBurst] = useState(0);
  return (
    <>
      <TapArea label="プレゼントを開ける" onTap={() => setBurst((n) => n + 1)}>
        <svg viewBox="0 0 340 200" className="absolute inset-0 size-full" aria-hidden="true">
          {/* 작은 상자들 */}
          <rect x="62" y="140" width="56" height="46" rx="3" fill="#2f6b9a" />
          <rect x="86" y="140" width="8" height="46" fill="#ffd36b" />
          <rect x="226" y="134" width="60" height="52" rx="3" fill="#3f8f5a" />
          <rect x="226" y="156" width="60" height="8" fill="#fff" />
          <rect x="252" y="134" width="8" height="52" fill="#fff" />
          {/* 큰 상자 몸통 */}
          <rect x="128" y="104" width="88" height="82" rx="4" fill="#fbf3e4" />
          <rect x="166" y="104" width="12" height="82" fill="#d42a30" />
        </svg>
        {/* 큰 상자 뚜껑: 누르면 튀어 오름 */}
        <span key={burst} className="absolute left-[calc(50%-50px)] top-[82px] h-[34px] w-[100px]" style={{ animation: burst ? "x2-lid 1.1s cubic-bezier(0.2,0.8,0.3,1)" : "x2-lidIdle 2.4s ease-in-out infinite" }}>
          <svg viewBox="0 0 100 34" className="size-full" aria-hidden="true">
            <rect x="0" y="12" width="100" height="22" rx="4" fill="#fffaf0" />
            <rect x="44" y="12" width="12" height="22" fill="#d42a30" />
            <path d="M50 12 C34 -6 18 6 34 12 Z M50 12 C66 -6 82 6 66 12 Z" fill="#d42a30" />
            <circle cx="50" cy="12" r="5" fill="#b81f25" />
          </svg>
        </span>
        <Confetti burst={burst} x="50%" y="104px" />
      </TapArea>
      <p aria-hidden="true" className={`${LAYER} inset-x-0 top-[192px] text-center text-[11px] tracking-[0.15em] text-white/70`}>
        {hint}
      </p>
      <Glitter count={14} color="#ffe3a8" />
    </>
  );
}

// ── 11 오로라의 숲 ──
function AuroraForestDecor() {
  return (
    <>
      <Aurora />
      <Art>
        {[[30, 30], [70, 64], [110, 22], [240, 40], [290, 18], [320, 70]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.4" fill="#fff" style={{ animation: `pp-blink ${2 + i * 0.4}s ease-in-out ${-i * 0.5}s infinite` }} />
        ))}
        <path d="M0 170 C80 158 160 166 340 156 V200 H0 Z" fill="#e8f2fa" />
        {/* 침엽수 숲 */}
        {Array.from({ length: 12 }, (_, i) => {
          const x = 8 + i * 30;
          const h = 46 + ((i * 17) % 30);
          return <path key={i} d={`M${x} ${170 - h} L${x + 14} 170 H${x - 14} Z`} fill={i % 2 ? "#0a1e30" : "#0e2638"} />;
        })}
        {/* 오두막 */}
        <rect x="146" y="140" width="48" height="32" fill="#3a2418" />
        <path d="M138 142 L170 118 L202 142 Z" fill="#f4f7fd" />
        <rect x="160" y="150" width="14" height="12" fill="#ffd27a" style={{ animation: "pp-blink 3s ease-in-out infinite" }} />
        <circle cx="167" cy="156" r="16" fill="#ffd27a" opacity="0.18" />
        <rect x="184" y="122" width="8" height="14" fill="#3a2418" />
      </Art>
      <Snowfall count={12} color="#ffffff" opacity={0.7} />
    </>
  );
}

// ── 12 오너먼트 (흔들흔들) ──
function OrnamentsDecor() {
  const balls = [
    { x: 50, len: 70, r: 22, c1: "#c0262b", c2: "#e85a5a", d: 0 },
    { x: 112, len: 110, r: 18, c1: "#2f6b9a", c2: "#5a9ad0", d: -0.5 },
    { x: 170, len: 60, r: 26, c1: "#c9a04e", c2: "#f1d58a", d: -1 },
    { x: 228, len: 104, r: 18, c1: "#2f6b4a", c2: "#5aa87a", d: -1.5 },
    { x: 290, len: 74, r: 22, c1: "#8a3a8a", c2: "#c070c0", d: -2 },
  ];
  return (
    <>
      <Art>
        <defs>
          {balls.map((b, i) => (
            <radialGradient key={i} id={`om-${i}`} cx="0.35" cy="0.3">
              <stop offset="0" stopColor={b.c2} />
              <stop offset="1" stopColor={b.c1} />
            </radialGradient>
          ))}
        </defs>
        {/* 위의 솔가지 */}
        <path d="M-10 8 Q170 26 350 8" stroke="#2f6b4a" strokeWidth="14" fill="none" strokeLinecap="round" />
        {Array.from({ length: 18 }, (_, i) => (
          <path key={i} d={`M${i * 20} ${10 + Math.sin(i) * 3} l8 10 l-14 -2 z`} fill={i % 2 ? "#3f8a5c" : "#256e3b"} />
        ))}
        {balls.map((b, i) => (
          <g key={i} style={{ animation: `x2-swing ${2.6 + i * 0.25}s ease-in-out ${b.d}s infinite`, transformOrigin: `${b.x}px 14px` }}>
            <path d={`M${b.x} 14 V${14 + b.len}`} stroke="#c9a04e" strokeWidth="1.2" />
            <rect x={b.x - 5} y={10 + b.len} width="10" height="7" rx="1.5" fill="#d8b25c" />
            <circle cx={b.x} cy={17 + b.len + b.r} r={b.r} fill={`url(#om-${i})`} />
            {/* 무늬 띠 */}
            <path d={`M${b.x - b.r + 2} ${17 + b.len + b.r} Q${b.x} ${17 + b.len + b.r + 8} ${b.x + b.r - 2} ${17 + b.len + b.r}`} stroke="#fff6d8" strokeWidth="2" fill="none" opacity="0.7" />
            <circle cx={b.x - b.r * 0.35} cy={17 + b.len + b.r * 0.6} r={b.r * 0.22} fill="#fff" opacity="0.55" />
          </g>
        ))}
      </Art>
      <Sheen color="rgba(255,255,255,0.35)" />
      <Glitter count={14} color="#d8b25c" />
    </>
  );
}

// ── 13 포인세티아 ──
function Poinsettia({ x, y, s, dur }: { x: number; y: number; s: number; dur: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g style={{ animation: `x2-spin ${dur}s linear infinite` }}>
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d="M0 0 C10 -12 8 -36 0 -48 C-8 -36 -10 -12 0 0 Z" fill="#e0303a" stroke="#f1cf7a" strokeWidth="1.2" transform={`rotate(${i * 45})`} />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <path key={`s${i}`} d="M0 0 C6 -8 5 -24 0 -32 C-5 -24 -6 -8 0 0 Z" fill="#b81f2a" transform={`rotate(${i * 45 + 22.5})`} />
        ))}
      </g>
      {Array.from({ length: 7 }, (_, i) => (
        <circle key={i} cx={Math.cos(i) * 6} cy={Math.sin(i) * 6} r="3" fill="#f1cf7a" />
      ))}
    </g>
  );
}

function PoinsettiaDecor() {
  return (
    <>
      <span aria-hidden="true" className={`${LAYER} inset-3 rounded-[12px] border-[1.5px] border-[#f1cf7a]/80`} />
      <Art>
        {/* 잎 */}
        <path d="M110 150 C80 150 60 130 64 110 C90 112 104 130 110 150 Z" fill="#2f6b4a" />
        <path d="M230 150 C260 150 280 130 276 110 C250 112 236 130 230 150 Z" fill="#2f6b4a" />
        <Poinsettia x={170} y={104} s={1.3} dur={60} />
        <Poinsettia x={86} y={70} s={0.7} dur={48} />
        <Poinsettia x={258} y={74} s={0.75} dur={54} />
      </Art>
      <Sheen color="rgba(255,220,160,0.18)" />
      <Glitter count={18} color="#f1cf7a" />
    </>
  );
}

// ── 14 징글벨 (누르면 딩동) ──
function Bell({ x, flip, ringKey }: { x: number; flip?: boolean; ringKey: number }) {
  return (
    <g transform={`translate(${x} 40) ${flip ? "scale(-1 1)" : ""}`}>
      <g key={ringKey} style={{ animation: ringKey ? "x2-ding 1.2s ease-out" : "pp-ring 2.6s ease-in-out infinite", transformOrigin: "0px 0px" }}>
        <path d="M0 0 C-22 0 -26 22 -26 44 C-26 58 -34 66 -38 72 H38 C34 66 26 58 26 44 C26 22 22 0 0 0 Z" fill="url(#bl-gold)" />
        <path d="M-14 16 C-12 10 -6 6 0 6" stroke="#fff6d8" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
        <path d="M-38 72 H38" stroke="#a87a2e" strokeWidth="4" strokeLinecap="round" />
        <circle cx="0" cy="80" r="7" fill="#d8b25c" />
      </g>
    </g>
  );
}

function BellsDecor() {
  const hint = useTapHint("ring");
  const [ring, setRing] = useState(0);
  const ctx = useRef<AudioContext | null>(null);
  return (
    <>
      <TapArea
        label="ベルを鳴らす"
        onTap={() => {
          ringBell(ctx);
          setRing((n) => n + 1);
        }}
      >
        <svg viewBox="0 0 340 200" className="absolute inset-0 size-full" aria-hidden="true">
          <defs>
            <linearGradient id="bl-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#b8893a" />
              <stop offset="0.45" stopColor="#f6e1a6" />
              <stop offset="0.6" stopColor="#d8b25c" />
              <stop offset="1" stopColor="#a87a2e" />
            </linearGradient>
          </defs>
          {/* 울림 원 */}
          {ring > 0 && (
            <g key={`w${ring}`}>
              {[0, 0.15, 0.3].map((d) => (
                <circle key={d} cx="170" cy="96" r="40" fill="none" stroke="#f1cf7a" strokeWidth="2" style={{ animation: `x2-wave-ring 1.2s ease-out ${d}s both`, transformOrigin: "170px 96px" }} />
              ))}
            </g>
          )}
          <Bell x={126} ringKey={ring} />
          <Bell x={214} flip ringKey={ring} />
          {/* 호랑가시 + 리본 */}
          <path d="M150 34 C130 20 120 30 136 38 Z M190 34 C210 20 220 30 204 38 Z" fill="#2f6b4a" />
          <g transform="translate(170 36)">
            <path d="M0 0 C-18 -16 -36 -4 -22 6 C-14 10 0 0 0 0 Z" fill="#c0262b" />
            <path d="M0 0 C18 -16 36 -4 22 6 C14 10 0 0 0 0 Z" fill="#c0262b" />
            <circle r="6" fill="#e0303a" />
          </g>
        </svg>
      </TapArea>
      <p aria-hidden="true" className={`${LAYER} inset-x-0 top-[150px] text-center text-[11px] tracking-[0.15em]`} style={{ color: "rgba(241,207,122,0.8)" }}>
        {hint}
      </p>
      <Glitter count={16} color="#f1cf7a" />
    </>
  );
}

// ── 15 핫코코아 ──
function CocoaDecor() {
  return (
    <>
      <Art>
        {/* 접시와 쿠키 */}
        <ellipse cx="170" cy="184" rx="120" ry="12" fill="#fff" stroke="#e8d8c8" />
        <g transform="translate(76 160)">
          <circle r="16" fill="#c98a4b" />
          {[[-6, -4], [5, -6], [2, 6], [-7, 6]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2.4" fill="#5a3a22" />
          ))}
        </g>
        <g transform="translate(266 162)">
          <path d="M0 -18 L5 -6 18 -6 8 2 12 16 0 8 -12 16 -8 2 -18 -6 -5 -6 Z" fill="#c98a4b" />
          <path d="M0 -10 L2 -4 8 -4 3 0 5 6 0 3 -5 6 -3 0 -8 -4 -2 -4 Z" fill="#fff" opacity="0.7" />
        </g>
        {/* 머그잔 */}
        <path d="M120 82 H220 V160 Q220 176 204 176 H136 Q120 176 120 160 Z" fill="#c0262b" />
        <path d="M220 100 Q250 100 250 124 Q250 148 220 146" stroke="#c0262b" strokeWidth="12" fill="none" />
        <path d="M120 110 H220 M120 128 H220" stroke="#fff" strokeWidth="5" opacity="0.9" />
        <ellipse cx="170" cy="82" rx="50" ry="10" fill="#6b3a22" />
        {/* 마시멜로 */}
        <rect x="140" y="70" width="16" height="13" rx="4" fill="#fff" transform="rotate(-12 148 76)" />
        <rect x="160" y="68" width="16" height="13" rx="4" fill="#ffe6ee" transform="rotate(8 168 74)" />
        <rect x="180" y="72" width="15" height="12" rx="4" fill="#fff" />
        {/* 꽂힌 캔디케인 */}
        <path d="M200 84 V40 A10 10 0 0 1 220 40 V46" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
        <path d="M200 76 V70 M200 62 V56 M200 48 V42 M206 32 L212 31" stroke="#d42a30" strokeWidth="7" />
        {/* 김: 위로 피어오르며 사라짐 */}
        {[140, 166, 190].map((x, i) => (
          <path
            key={x}
            d={`M${x} 60 C${x - 10} 46 ${x + 10} 36 ${x} 22 C${x - 8} 12 ${x + 6} 4 ${x} -4`}
            stroke="#fff"
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
            opacity="0.85"
            style={{ animation: `x2-steam 3s ease-in-out ${-i}s infinite`, transformOrigin: `${x}px 60px` }}
          />
        ))}
      </Art>
      <Glitter count={8} color="#ffffff" />
    </>
  );
}

// ── 16 북극곰 ──
function PolarBearDecor() {
  return (
    <>
      <Art>
        {[[24, 24], [70, 50], [120, 18], [250, 28], [300, 56], [320, 16]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.5" fill="#fff" style={{ animation: `pp-blink ${2 + i * 0.5}s ease-in-out ${-i * 0.4}s infinite` }} />
        ))}
        {/* 얼음 언덕 */}
        <path d="M0 168 L40 150 L90 162 L150 146 L220 160 L280 144 L340 158 V200 H0 Z" fill="#eaf4fb" />
        <path d="M150 146 L170 160 L220 160 Z" fill="#cfe2f0" />
        {/* 곰 몸 */}
        <g transform="translate(130 70)">
          <ellipse cx="44" cy="70" rx="46" ry="34" fill="#ffffff" />
          <ellipse cx="22" cy="98" rx="14" ry="8" fill="#f2f7fb" />
          <ellipse cx="66" cy="98" rx="14" ry="8" fill="#f2f7fb" />
          {/* 머리 */}
          <circle cx="44" cy="30" r="26" fill="#ffffff" />
          <circle cx="24" cy="10" r="8" fill="#ffffff" />
          <circle cx="64" cy="10" r="8" fill="#ffffff" />
          <circle cx="24" cy="10" r="4" fill="#f4d6dc" />
          <circle cx="64" cy="10" r="4" fill="#f4d6dc" />
          <ellipse cx="44" cy="40" rx="11" ry="8" fill="#f2f7fb" />
          <ellipse cx="44" cy="36" rx="4.5" ry="3.2" fill="#2b3448" />
          <circle cx="34" cy="26" r="3" fill="#2b3448" />
          <circle cx="54" cy="26" r="3" fill="#2b3448" />
          <circle cx="28" cy="36" r="4" fill="#ffb3c0" opacity="0.6" />
          <circle cx="60" cy="36" r="4" fill="#ffb3c0" opacity="0.6" />
          {/* 목도리 */}
          <rect x="18" y="52" width="52" height="9" rx="4.5" fill="#2f6b4a" />
          <rect x="54" y="56" width="10" height="22" rx="4" fill="#2f6b4a" />
          {/* 등불을 든 팔 */}
          <ellipse cx="88" cy="66" rx="10" ry="16" fill="#ffffff" transform="rotate(-30 88 66)" />
        </g>
        {/* 등불: 따스하게 깜빡임 */}
        <g transform="translate(232 112)">
          <path d="M0 -30 V-18" stroke="#8a6a3a" strokeWidth="2" />
          <defs>
            <radialGradient id="pb-glow">
              <stop offset="0" stopColor="#ffd27a" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="0" cy="0" r="44" fill="url(#pb-glow)" style={{ animation: "x2-lantern 2s ease-in-out infinite", transformOrigin: "0px 0px" }} />
          <rect x="-10" y="-18" width="20" height="30" rx="4" fill="#ffd27a" stroke="#8a6a3a" strokeWidth="2" />
          <rect x="-12" y="-21" width="24" height="5" rx="2" fill="#8a6a3a" />
          <ellipse cx="0" cy="-2" rx="3.5" ry="6" fill="#ff8a2a" style={{ animation: "xf-flame 0.8s ease-in-out infinite", transformOrigin: "0px 4px" }} />
        </g>
      </Art>
      <Snowfall count={18} color="#ffffff" opacity={0.85} />
    </>
  );
}

// ── 17 눈 결정 ──
function Flake({ x, y, r, dur, op }: { x: number; y: number; r: number; dur: number; op: number }) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={op}>
      <g style={{ animation: `x2-spin ${dur}s linear infinite` }}>
        {Array.from({ length: 6 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 60})`} stroke="#7fb0dc" strokeWidth={r / 14} strokeLinecap="round" fill="none">
            <path d={`M0 0 V${-r}`} />
            <path d={`M0 ${-r * 0.45} L${-r * 0.22} ${-r * 0.62} M0 ${-r * 0.45} L${r * 0.22} ${-r * 0.62}`} />
            <path d={`M0 ${-r * 0.72} L${-r * 0.16} ${-r * 0.86} M0 ${-r * 0.72} L${r * 0.16} ${-r * 0.86}`} />
          </g>
        ))}
        <circle r={r * 0.12} fill="#a8cdee" />
      </g>
    </g>
  );
}

function CrystalDecor() {
  return (
    <>
      {/* 가장자리 서리 */}
      <span aria-hidden="true" className={`${LAYER} inset-0`} style={{ boxShadow: "inset 0 0 40px 10px rgba(255,255,255,0.9)" }} />
      <Art h={190}>
        <Flake x={170} y={92} r={70} dur={40} op={1} />
        <Flake x={56} y={50} r={30} dur={26} op={0.8} />
        <Flake x={286} y={60} r={34} dur={30} op={0.8} />
        <Flake x={74} y={150} r={18} dur={20} op={0.6} />
        <Flake x={270} y={156} r={20} dur={22} op={0.6} />
      </Art>
      <Sheen color="rgba(255,255,255,0.7)" />
      <Glitter count={22} color="#ffffff" />
      <Snowfall count={10} color="#b9d6f0" opacity={0.8} />
    </>
  );
}

// ── 18 성탄의 촛불 ──
function CandlesDecor() {
  const candles = [
    { x: 116, h: 70, d: 0 },
    { x: 170, h: 100, d: -0.3 },
    { x: 224, h: 80, d: -0.6 },
  ];
  return (
    <>
      <Art>
        <defs>
          <radialGradient id="cd-glow">
            <stop offset="0" stopColor="#ffcf7a" stopOpacity="0.6" />
            <stop offset="1" stopColor="#ffcf7a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {candles.map((c, i) => {
          const top = 176 - c.h;
          return (
            <g key={i}>
              <circle cx={c.x} cy={top - 14} r="40" fill="url(#cd-glow)" style={{ animation: `x2-lantern 1.8s ease-in-out ${c.d}s infinite`, transformOrigin: `${c.x}px ${top - 12}px` }} />
              <rect x={c.x - 14} y={top} width="28" height={c.h} rx="3" fill="#fbf3e4" />
              <path d={`M${c.x - 14} ${top + 6} Q${c.x - 8} ${top + 14} ${c.x - 4} ${top + 4}`} fill="#fbf3e4" />
              <rect x={c.x - 14} y={top} width="8" height={c.h} fill="#ffffff" opacity="0.5" />
              <path d={`M${c.x} ${top} V${top - 6}`} stroke="#3a2a22" strokeWidth="1.6" />
              <g style={{ animation: `xf-flame 0.7s ease-in-out ${c.d}s infinite`, transformOrigin: `${c.x}px ${top - 4}px` }}>
                <path d={`M${c.x} ${top - 28} C${c.x + 8} ${top - 16} ${c.x + 7} ${top - 4} ${c.x} ${top - 4} C${c.x - 7} ${top - 4} ${c.x - 8} ${top - 16} ${c.x} ${top - 28} Z`} fill="#ffb02e" />
                <path d={`M${c.x} ${top - 20} C${c.x + 4} ${top - 12} ${c.x + 3} ${top - 5} ${c.x} ${top - 5} C${c.x - 3} ${top - 5} ${c.x - 4} ${top - 12} ${c.x} ${top - 20} Z`} fill="#fff3b0" />
              </g>
            </g>
          );
        })}
        {/* 아래 호랑가시 */}
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${70 + i * 25} 182 C${80 + i * 25} 170 ${92 + i * 25} 174 ${96 + i * 25} 182 C${88 + i * 25} 192 ${78 + i * 25} 192 ${70 + i * 25} 182 Z`} fill={i % 2 ? "#2f6b4a" : "#3f8a5c"} />
        ))}
        {[110, 150, 196, 236].map((x) => (
          <circle key={x} cx={x} cy="184" r="5" fill="#c0262b" />
        ))}
      </Art>
      <Glitter count={14} color="#ffcf7a" />
    </>
  );
}

export const DECOR2: Record<Xmas2Key, () => ReactNode> = {
  gingerbread: GingerbreadDecor,
  candycane: CandyCaneDecor,
  snowman: SnowmanDecor,
  reindeer: ReindeerDecor,
  presents: PresentsDecor,
  auroraforest: AuroraForestDecor,
  ornaments: OrnamentsDecor,
  poinsettia: PoinsettiaDecor,
  bells: BellsDecor,
  cocoa: CocoaDecor,
  polarbear: PolarBearDecor,
  crystal: CrystalDecor,
  candles: CandlesDecor,
};

export const XMAS2_KEYFRAMES = `
@keyframes x2-sprinkle {
  0% { transform: translate3d(0, 0, 0) rotate(0deg); }
  100% { transform: translate3d(var(--drift), 540px, 0) rotate(var(--spin)); }
}
@keyframes x2-wave {
  0%, 100% { transform: rotate(-12deg); }
  50% { transform: rotate(14deg); }
}
@keyframes x2-stripe {
  0% { transform: translateX(-34px); }
  100% { transform: translateX(0); }
}
@keyframes x2-spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
@keyframes x2-hop {
  0%, 100% { transform: translateY(0) scale(1, 1); }
  15% { transform: translateY(6px) scale(1.08, 0.9); }
  45% { transform: translateY(-34px) scale(0.95, 1.06); }
  75% { transform: translateY(0) scale(1.06, 0.94); }
}
@keyframes x2-burst {
  0% { transform: translate3d(0, 0, 0) rotate(0deg); opacity: 1; }
  100% { transform: translate3d(var(--dx), var(--dy), 0) rotate(var(--rot)); opacity: 0; }
}
@keyframes x2-nose {
  0%, 100% { opacity: 0.4; transform: scale(0.8); }
  50% { opacity: 1; transform: scale(1.15); }
}
@keyframes x2-lid {
  0% { transform: translateY(0) rotate(0deg); }
  35% { transform: translateY(-46px) rotate(-14deg); }
  70% { transform: translateY(-8px) rotate(4deg); }
  100% { transform: translateY(0) rotate(0deg); }
}
@keyframes x2-lidIdle {
  0%, 85%, 100% { transform: translateY(0) rotate(0deg); }
  90% { transform: translateY(-5px) rotate(-3deg); }
  95% { transform: translateY(-2px) rotate(2deg); }
}
@keyframes x2-swing {
  0%, 100% { transform: rotate(-5deg); }
  50% { transform: rotate(5deg); }
}
@keyframes x2-ding {
  0% { transform: rotate(0deg); }
  15% { transform: rotate(-24deg); }
  35% { transform: rotate(20deg); }
  55% { transform: rotate(-12deg); }
  75% { transform: rotate(6deg); }
  100% { transform: rotate(0deg); }
}
@keyframes x2-wave-ring {
  0% { transform: scale(0.6); opacity: 0.9; }
  100% { transform: scale(2.6); opacity: 0; }
}
@keyframes x2-steam {
  0% { transform: translateY(6px) scaleY(0.8); opacity: 0; }
  30% { opacity: 0.85; }
  100% { transform: translateY(-14px) scaleY(1.1); opacity: 0; }
}
@keyframes x2-lantern {
  0%, 100% { transform: scale(0.92); opacity: 0.6; }
  40% { transform: scale(1.08); opacity: 1; }
  70% { transform: scale(0.98); opacity: 0.75; }
}
`;
