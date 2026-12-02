"use client";

// 감정표현 배지와 꽃잎 메뉴 (Task 029-3, 12.2 수정).
// - 내 캐릭터가 멈추면 0.15초 뒤 머리 위에 작은 😊 배지가 톡 나타납니다. 걷거나 감정표현을 하는 동안에는 숨습니다.
// - 배지를 누르면 머리 위에 동작 6개가 꽃잎처럼 부채꼴로 펼쳐지고, 배지는 ✕(닫기)로 바뀝니다.
// - 하나를 고르면 접히고, 땅을 누르면 걷지 않고 접히기만 합니다 (VillageView의 땅 누르기 처리).
//
// 💡 12.2 변경 까닭: 예전에는 "캐릭터 자체를 누르면" 메뉴가 열렸는데, 캐릭터 근처 땅을 눌러 걸으려 할 때도
//    메뉴가 열려 걷기와 겹쳤습니다. 그래서 캐릭터 누르기를 없애고, 누를 곳을 작은 배지 하나로 정했습니다.
//    왼쪽 아래 😊 버튼도 같은 일을 하는 버튼이 둘이 되지 않게 뺐습니다.
//
// ⚡ 자리 옮기기: Player.tsx가 매 장면 캐릭터의 화면 자리(CharacterScreen)를 적은 직후 알려 주면,
//    바깥 상자 하나의 transform과 배지의 보임 여부만 바꿉니다. 값이 그대로면 적지 않고, React도 다시 그리지 않습니다.

import { useEffect, useRef, type CSSProperties } from "react";
import { Smile, X } from "lucide-react";
import { EMOTE_KINDS, type EmoteKind } from "@/lib/village/emotes";
import { EmoteIcon } from "./EmoteIcon";
import { PETAL_RADIUS, PETAL_SIZE, petalOffsets, type CharacterScreen } from "@/lib/village/emoteWheel";
import { UI_COLORS } from "@/lib/village/theme";

interface EmoteWheelProps {
  /** 내 캐릭터가 화면에 보이는 자리 (Player.tsx가 매 장면 적음) */
  screen: CharacterScreen;
  /** 꽃잎 메뉴가 열려 있는지 */
  open: boolean;
  /** 배지를 눌렀을 때 (열기·닫기) */
  onToggle: () => void;
  labels: { open: string; close: string; names: Record<EmoteKind, string> };
  onPick: (kind: EmoteKind) => void;
}

/** 배지(와 꽃잎 가운데)를 머리 꼭대기보다 얼마나 위에 둘지(px) */
// 12.2: 16 → 26(너무 멂) → 20 (머리와 살짝만 띄움)
const ANCHOR_LIFT = 20;
/** 화면 가장자리에서 띄울 여백(px) */
const EDGE = 8;
/**
 * 멈춘 뒤 배지가 나타나기까지 기다리는 시간(밀리초).
 * 12.2 조정: 1000 → 300 → 0("더 빨리") → 150("살짝만 느리게")
 */
const BADGE_DELAY_MS = 150;
/** 배지의 보이는 크기와 누르는 범위(px). 누르는 범위는 보이는 것보다 조금 넉넉하게 둡니다 */
const BADGE_SIZE = 28;
const BADGE_HIT = 38;
const OFFSETS = petalOffsets(EMOTE_KINDS.length);

export function EmoteWheel({ screen, open, onToggle, labels, onPick }: EmoteWheelProps) {
  const layer = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLButtonElement>(null);
  // 매 장면 읽는 값이라 ref로 둡니다 (열림 상태가 바뀌어도 따라가기를 새로 시작하지 않게)
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    let lastPlace = "";
    let lastShown: boolean | null = null;
    // 멈추기 시작한 시각 (걷거나 감정표현 중이면 null)
    let stillSince: number | null = null;
    // Player.tsx가 매 장면 캐릭터의 화면 자리를 적은 "직후"에 불립니다 → 3D와 같은 장면에 움직여 떨리지 않습니다
    const follow = () => {
      const box = layer.current;
      const el = anchor.current;
      const b = badge.current;
      if (!box || !el || !b) return;
      const now = performance.now();
      const isOpen = openRef.current;
      // 열려 있으면 꽃잎이 화면 밖으로 잘리지 않게, 닫혀 있으면 배지만 화면 안에 들도록 가운데 자리를 당깁니다
      const reach = isOpen ? PETAL_RADIUS + PETAL_SIZE / 2 + EDGE : BADGE_HIT / 2 + EDGE;
      const x = Math.min(Math.max(screen.headX, reach), box.clientWidth - reach);
      const y = Math.max(screen.headY - ANCHOR_LIFT, reach);
      // 소수점 한 자리까지 씁니다: 정수로 반올림하면 카메라가 천천히 따라올 때 1px씩 툭툭 끊겨 보입니다
      const place = screen.visible ? `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)` : "hidden";
      if (place !== lastPlace) {
        lastPlace = place;
        if (place === "hidden") el.style.visibility = "hidden";
        else {
          el.style.visibility = "visible";
          el.style.transform = place;
        }
      }
      // 배지: 열려 있으면 늘 보임(✕), 닫혀 있으면 멈춘 지 BADGE_DELAY_MS가 지났을 때만
      if (screen.still) stillSince ??= now;
      else stillSince = null;
      const shown = isOpen || (stillSince !== null && now - stillSince >= BADGE_DELAY_MS);
      if (shown !== lastShown) {
        lastShown = shown;
        // 나타날 때만 스르륵(0.15초), 숨을 때는 바로 숨깁니다 (12.2: 사라지는 0.15초 동안 머리 위 효과와 겹쳐 보였음)
        b.style.transition = shown ? "" : "none";
        b.style.opacity = shown ? "1" : "0";
        b.style.transform = shown ? "scale(1)" : "scale(0.6)";
        b.style.pointerEvents = shown ? "auto" : "none";
      }
    };
    const listeners = screen.listeners;
    listeners.add(follow);
    return () => {
      listeners.delete(follow);
    };
  }, [screen]);

  return (
    <div ref={layer} className="pointer-events-none absolute inset-0 z-30">
      <div ref={anchor} className="absolute left-0 top-0 size-0" style={{ visibility: "hidden" }}>
        {open &&
          EMOTE_KINDS.map((kind, i) => (
            <button
              key={kind}
              type="button"
              onClick={() => onPick(kind)}
              aria-label={labels.names[kind]}
              className={PETAL_CLASS}
              style={petalStyle(i)}
            >
              <EmoteIcon kind={kind} size={24} />
            </button>
          ))}
        {/* 배지: 누르는 범위(38px) 안에 보이는 동그라미(28px). 처음엔 숨겨 두고 따라가기가 보임 여부를 정합니다 */}
        <button
          ref={badge}
          type="button"
          onClick={onToggle}
          aria-label={open ? labels.close : labels.open}
          aria-expanded={open}
          className="absolute flex items-center justify-center transition-[opacity,transform] duration-150 ease-out"
          style={{
            left: -BADGE_HIT / 2,
            top: -BADGE_HIT / 2,
            width: BADGE_HIT,
            height: BADGE_HIT,
            opacity: 0,
            pointerEvents: "none",
          }}
        >
          <span
            className="flex items-center justify-center rounded-full shadow-[0_4px_12px_rgba(20,26,54,0.25)] ring-1 ring-[#232b52]/10"
            style={{
              width: BADGE_SIZE,
              height: BADGE_SIZE,
              backgroundColor: open ? UI_COLORS.navy : "rgba(255,255,255,0.95)",
              color: open ? "#ffffff" : UI_COLORS.navy,
            }}
          >
            {open ? (
              <X className="size-4" strokeWidth={2.6} aria-hidden="true" />
            ) : (
              <Smile className="size-[18px]" strokeWidth={2.2} aria-hidden="true" />
            )}
          </span>
        </button>
      </div>
    </div>
  );
}

const PETAL_CLASS =
  "pointer-events-auto absolute flex items-center justify-center rounded-full bg-white/95 shadow-[0_6px_18px_rgba(20,26,54,0.22)] ring-1 ring-[#232b52]/10 transition-transform active:scale-90";
/** 꽃잎 i번의 자리와 펼쳐지는 움직임 (app/globals.css의 emote-petal: 가운데에서 제자리로 튀어나옴) */
function petalStyle(i: number): CSSProperties {
  const o = OFFSETS[i];
  return {
    width: PETAL_SIZE,
    height: PETAL_SIZE,
    left: o.x - PETAL_SIZE / 2,
    top: o.y - PETAL_SIZE / 2,
    ["--px" as string]: `${-o.x}px`,
    ["--py" as string]: `${-o.y}px`,
    animation: `emote-petal 0.24s cubic-bezier(0.3, 1.4, 0.6, 1) ${i * 0.025}s both`,
  };
}
