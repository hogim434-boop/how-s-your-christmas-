"use client";

// 감정표현(Task 029)을 할 때 캐릭터 머리 주변에 터지거나 떠오르는 "겨울 만화 기호"입니다.
// (Task 029-2: 흰 말풍선은 "무언가 말한 것"처럼 보여 어색하다는 피드백으로 바꿈)
//   예) 좋아 = 하트가 동동 / 축하 = 빨강·초록·금색 종이 조각이 팡 / 추워 = 눈송이가 하늘하늘
//
// 이름표(NameTag.tsx)와 같은 방식으로 "화면 위 일반 HTML"로 그립니다.
//  - EmoteEffectLayer: 효과 상자들(HTML). 3D 바깥(VillageView)에 둡니다. 감정표현이 시작되거나 끝날 때만 다시 그려집니다.
//  - placeEmoteEffect: 3D 장면 안(Player.tsx·RemoteChibis.tsx의 useFrame)에서 캐릭터 머리 위 3D 좌표를
//    화면 좌표로 바꿔 효과 상자를 그 자리로 옮깁니다.
//
// ⚡ 가볍게 지키는 규칙 (12.2 무게 점검: 화면 위 HTML 조각이 많으면 아이폰에서 부담이 될 수 있음)
//    - 한 사람당 조각 최대 4개 (MAX_PARTICLES), 효과를 보여 주는 사람은 최대 8명 (MAX_EFFECT_PEOPLE) → 화면 전체 최대 32개
//    - transform·opacity로만 움직입니다 (그림자·흐림 효과 없음 → 브라우저가 다시 칠하지 않고 겹쳐 붙이기만 함)
//    - 그림은 작은 SVG 아이콘 11개(모두 약 25KB, public/emotes)를 처음 한 번만 받아 둡니다. 끝나면 화면에서 바로 지웁니다.
//
// 💡 함께 효과 (Task 030): 하이파이브한 두 사람이 가까이 있으면, 둘 사이 위쪽에 큰 🙌가 한 번 더 터집니다.
//    조각 4개 × 동시에 최대 2개(MAX_BURSTS) → 화면 위 조각은 최대 32 + 8 = 40개
//    (12.2: 예전 "가까이에서 같은 감정표현이면 저절로 맞장구" 기능은 폐기)

import { useEffect, type CSSProperties } from "react";
import * as THREE from "three";
import type { PoseKind } from "@/lib/village/emotes";
import { GREET_WINDOW_MS } from "@/lib/village/greet";
import { MY_EMOTE_ID, useEmoteBursts, useEmoteIds, type EmoteStore } from "@/lib/village/emoteStore";
import { useRemoteIds, type RemoteStore } from "@/lib/village/remoteStore";

/** 효과의 기준점 높이 (캐릭터 발에서부터. 머리 꼭대기 조금 위) */
export const EMOTE_EFFECT_HEIGHT = 2.65;
/** 한 사람당 조각 수의 상한 */
export const MAX_PARTICLES = 4;
/** 효과를 동시에 보여 주는 사람 수의 상한 (넘으면 나 + 가장 최근에 한 사람 순) */
export const MAX_EFFECT_PEOPLE = 8;
/**
 * 머리 위 효과 전체의 크기 배율 (12.2 "조금 더 크게" 요청으로 1 → 1.3).
 * 조각 크기와 움직이는 거리를 함께 키웁니다. 조각 수는 그대로라 부담은 거의 같습니다
 * (글자 크기만 바뀌고, 움직임은 여전히 transform·opacity만 씀)
 */
const EFFECT_SCALE = 1.3;

/**
 * 조각 하나.
 * - glyph: 아이콘 이름 (public/emotes/<이름>.svg). 비우면 색(color) 네모 조각(종이 조각·짧은 선)
 * - x, y: 기준점에서 떨어진 시작 자리(px, 위가 -)
 * - motion: move = 시작 자리에서 (dx, dy)만큼 움직이며 사라짐 / pop = 톡 튀어나왔다 사라짐 / wave = 톡 튀어나와 좌우로 까딱
 *           hold = 5초 동안 떠서 기다림 / clap-mine·clap-other·clap-ring = 하이파이브의 내 손·상대 손(dx에서 날아옴)·금색 고리
 * - rot: 움직이는 동안 도는 각도(도) / tilt: 처음부터 기울어져 있는 각도(도)
 * - delay: 시작을 늦추는 시간(초)
 */
type Particle = {
  glyph: string;
  x: number;
  y: number;
  size: number;
  motion: "move" | "pop" | "wave" | "hold" | "clap-mine" | "clap-other" | "clap-ring";
  dx?: number;
  dy?: number;
  rot?: number;
  tilt?: number;
  delay?: number;
  color?: string;
};

/** 크리스마스 색 (lib/character/parts.ts의 색과 같은 계열) */
const RED = "#d4453e";
const GREEN = "#3f7f62";
const GOLD = "#e9b53c";
const NAVY = "#232b52";

/** 감정표현마다 머리 주변에 띄울 조각들 (각 MAX_PARTICLES개 이하) */
const EFFECTS: Record<PoseKind, Particle[]> = {
  // 👋 안녕: 손 모양이 톡 튀어나와 까딱까딱 + 작은 반짝이 둘
  hello: [
    { glyph: "waving-hand", x: 20, y: -8, size: 18, motion: "wave" },
    { glyph: "sparkles", x: -16, y: -4, size: 12, motion: "move", dx: -6, dy: -16, delay: 0.15 },
    { glyph: "sparkles", x: 30, y: -26, size: 10, motion: "move", dx: 6, dy: -12, delay: 0.4 },
  ],
  // 🥰 좋아: 크기가 다른 하트 셋이 차례로 동동 떠오름
  like: [
    { glyph: "red-heart", x: -4, y: -2, size: 15, motion: "move", dx: -12, dy: -36 },
    { glyph: "sparkling-heart", x: 10, y: 2, size: 11, motion: "move", dx: 14, dy: -42, delay: 0.3 },
    { glyph: "red-heart", x: -10, y: 4, size: 9, motion: "move", dx: -2, dy: -46, delay: 0.6 },
  ],
  // 🎉 축하: 점프할 때 빨강·초록·금색 종이 조각이 팡 퍼지고, 🎉가 톡
  party: [
    { glyph: "", x: -4, y: -4, size: 8, motion: "move", dx: -46, dy: -30, rot: 260, delay: 0.3, color: RED },
    { glyph: "", x: 4, y: -4, size: 8, motion: "move", dx: 44, dy: -36, rot: -240, delay: 0.3, color: GREEN },
    { glyph: "", x: 0, y: -8, size: 8, motion: "move", dx: 10, dy: -54, rot: 200, delay: 0.32, color: GOLD },
    { glyph: "party-popper", x: 0, y: -14, size: 18, motion: "pop", delay: 0.35 },
  ],
  // 🙇 고마워: 꾸벅할 때마다 금색 별이 반짝이며 떠오름
  thanks: [
    { glyph: "glowing-star", x: -16, y: 0, size: 15, motion: "move", dx: -4, dy: -20, delay: 0.15 },
    { glyph: "sparkles", x: 16, y: -6, size: 12, motion: "move", dx: 4, dy: -18, delay: 0.45 },
    { glyph: "glowing-star", x: 0, y: -18, size: 13, motion: "move", dx: 0, dy: -16, delay: 0.85 },
  ],
  // 🥶 추워: 눈송이가 하늘하늘 내려옴
  cold: [
    { glyph: "snowflake", x: -18, y: -16, size: 12, motion: "move", dx: -4, dy: 12, rot: 90 },
    { glyph: "snowflake", x: 18, y: -22, size: 10, motion: "move", dx: 5, dy: 14, rot: -90, delay: 0.3 },
    { glyph: "snowflake", x: 2, y: -30, size: 11, motion: "move", dx: -3, dy: 16, rot: 120, delay: 0.6 },
  ],
  // ❗ 놀람: 큰 느낌표가 톡 + 양옆으로 짧은 선이 퍼짐 (만화에서 깜짝 놀랄 때의 선)
  wow: [
    { glyph: "red-exclamation-mark", x: 0, y: -12, size: 22, motion: "pop" },
    { glyph: "", x: -14, y: -16, size: 3, motion: "move", dx: -8, dy: -6, tilt: -40, color: NAVY },
    { glyph: "", x: 14, y: -16, size: 3, motion: "move", dx: 8, dy: -6, tilt: 40, color: NAVY },
  ],
  // ✋ 하이파이브 (Task 030, 12.2 수정): 떠 있던 내 손에 상대 손이 옆에서 날아와 "손바닥끼리" 짝! + 금색 고리 + 반짝이
  //    💡 "하이파이브는 손바닥을 맞대는 것" 피드백(12.2): 손바닥이 화면 쪽을 보는 ✋ 대신,
  //       손바닥이 오른쪽을 보는 손(빨간 소매, 나)과 왼쪽을 보는 손(초록 소매, 상대)을 써서 손바닥이 서로 마주 닿게 했습니다.
  //    두 손의 가운데 거리 14 = 아이콘 크기 22 × 0.62 (아이콘 안에서 손바닥 끝이 양쪽 19%·81% 자리) → 손바닥 끝이 딱 닿음.
  //    맞닿는 때는 몸이 뛰어오르는 0.36초입니다.
  highfive: [
    { glyph: "rightwards-pushing-hand", x: -3, y: -14, size: 22, motion: "clap-mine" },
    { glyph: "leftwards-pushing-hand", x: 11, y: -14, size: 22, motion: "clap-other", dx: 40 },
    { glyph: "", x: 4, y: -18, size: 18, motion: "clap-ring", color: GOLD },
    { glyph: "sparkles", x: 4, y: -26, size: 12, motion: "move", dx: 0, dy: -24, delay: 0.36 },
  ],
};

/**
 * 인사 요청(Task 030)을 보낸 안녕: 손 하나가 떠올라 받을 수 있는 5초 동안 살랑살랑 기다립니다.
 * 누가 받으면 이 자리에서 하이파이브 효과(위 highfive, 내 손 = 같은 자리)로 이어집니다.
 */
const GREET_WAIT: Particle[] = [
  { glyph: "rightwards-pushing-hand", x: -3, y: -14, size: 22, motion: "hold" },
  { glyph: "sparkles", x: -12, y: -6, size: 11, motion: "move", dx: -6, dy: -14, delay: 0.15 },
];

/** 함께 효과(Task 030): 가운데에 큰 🙌가 톡 튀어나오고, 금색 별 셋이 사방으로 퍼집니다 */
const BURST_PARTICLES: Particle[] = [
  { glyph: "raising-hands", x: 0, y: 0, size: 30, motion: "pop", delay: 0.3 },
  { glyph: "sparkles", x: -6, y: 0, size: 14, motion: "move", dx: -44, dy: -18, rot: 90, delay: 0.4 },
  { glyph: "sparkles", x: 6, y: 0, size: 14, motion: "move", dx: 44, dy: -18, rot: -90, delay: 0.4 },
  { glyph: "glowing-star", x: 0, y: -8, size: 12, motion: "move", dx: 0, dy: -44, rot: 120, delay: 0.48 },
];

/** 효과 상자의 HTML id */
const effectElementId = (id: string) => `emote-effect-${id}`;
/** 함께 효과 상자의 HTML id */
const burstElementId = (key: number) => `emote-burst-${key}`;
/** 함께 효과를 띄우는 높이 (두 사람의 머리 효과보다 조금 위) */
const BURST_HEIGHT = EMOTE_EFFECT_HEIGHT + 0.6;

interface EmoteEffectLayerProps {
  store: EmoteStore;
  /** 다른 주민 보관함. 화면에서 사라진 주민의 효과가 제자리에 남지 않게, 지금 그려진 주민 것만 띄웁니다 */
  remoteStore: RemoteStore;
}

/** 효과 상자 모음 (3D 위에 겹쳐 보이며 터치는 통과시킵니다) */
export function EmoteEffectLayer({ store, remoteStore }: EmoteEffectLayerProps) {
  useEffect(preloadIcons, []);
  const ids = useEmoteIds(store);
  const bursts = useEmoteBursts(store);
  const remoteIds = useRemoteIds(remoteStore);
  const shown = pickShown(store, ids, remoteIds);
  if (shown.length === 0 && bursts.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
      {shown.map((id) => {
        const entry = store.read(id);
        if (!entry) return null;
        return (
          // 바깥 상자: 자리만 옮깁니다 (placeEmoteEffect가 transform을 적음). 처음엔 숨겨 두고 자리가 정해지면 보입니다
          <span key={id} id={effectElementId(id)} className="absolute left-0 top-0 size-0" style={{ visibility: "hidden" }}>
            {/* 안쪽: key가 바뀌면(또 누르면) 새로 만들어져 처음부터 다시 터집니다 */}
            <span key={entry.seq} className="absolute left-0 top-0 select-none">
              {(entry.greet ? GREET_WAIT : EFFECTS[entry.kind]).slice(0, MAX_PARTICLES).map((p, i) => (
                <Piece key={i} p={p} />
              ))}
            </span>
          </span>
        );
      })}
      {/* 함께 효과 (자리는 placeEmoteBursts가 적음) */}
      {bursts.map((b) => (
        <span key={b.key} id={burstElementId(b.key)} className="absolute left-0 top-0 size-0" style={{ visibility: "hidden" }}>
          <span className="absolute left-0 top-0 select-none">
            {BURST_PARTICLES.map((p, i) => (
              <Piece key={i} p={p} />
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

/**
 * 조각 하나. 아이콘이 있으면 그림(SVG), 없으면 색 네모.
 * 💡 next/image 대신 img를 씁니다: 32px짜리 작은 SVG라 크기 조절·변환이 필요 없고, 한 번 받으면 브라우저가 기억해 둡니다
 */
function Piece({ p }: { p: Particle }) {
  const style = particleStyle(p);
  if (p.glyph === "") return <span className="absolute block" style={style} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={emoteIconUrl(p.glyph)}
      alt=""
      draggable={false}
      // max-w-none: Tailwind 기본 규칙(그림 폭 ≤ 감싼 상자 폭)이 크기 0인 효과 상자에 걸려 그림이 안 보이던 것을 막습니다
      className="absolute block max-w-none select-none"
      style={{ ...style, width: style.fontSize, height: style.fontSize }}
    />
  );
}

/** 아이콘 그림 주소 (public/emotes 폴더. Microsoft Fluent Emoji Flat, MIT → public/emotes/LICENSE.txt) */
const emoteIconUrl = (name: string) => `/emotes/${name}.svg`;

/** 감정표현에 쓰는 아이콘 이름 전부 (미리 받아 두기용) */
const ALL_ICONS = [
  ...new Set([...Object.values(EFFECTS).flat(), ...BURST_PARTICLES, ...GREET_WAIT].map((p) => p.glyph).filter((g) => g !== "")),
];
let preloaded = false;
/**
 * 아이콘을 미리 받아 둡니다 (처음 감정표현을 할 때 그림이 늦게 떠 비어 보이지 않게).
 * 11개, 모두 합쳐 약 25KB. 마을 화면에 처음 들어올 때 한 번만 합니다.
 */
function preloadIcons() {
  if (preloaded || typeof window === "undefined") return;
  preloaded = true;
  for (const name of ALL_ICONS) new Image().src = emoteIconUrl(name);
}

/** 보여 줄 사람 고르기: 지금 그려진 사람만, 많으면 나 + 가장 최근에 시작한 사람 순으로 MAX_EFFECT_PEOPLE명 */
function pickShown(store: EmoteStore, ids: readonly string[], remoteIds: readonly string[]): string[] {
  const drawn = ids.filter((id) => id === MY_EMOTE_ID || remoteIds.includes(id));
  if (drawn.length <= MAX_EFFECT_PEOPLE) return drawn;
  return drawn
    .map((id) => ({ id, rank: id === MY_EMOTE_ID ? Infinity : (store.read(id)?.seq ?? 0) }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, MAX_EFFECT_PEOPLE)
    .map((o) => o.id);
}

/** 조각 하나의 모양과 움직임 (움직임은 app/globals.css의 emote-move·emote-pop·emote-wave) */
function particleStyle(raw: Particle): CSSProperties {
  const k = EFFECT_SCALE;
  const p = { ...raw, x: raw.x * k, y: raw.y * k, size: raw.size * k, dx: (raw.dx ?? 0) * k, dy: (raw.dy ?? 0) * k };
  // 하이파이브·기다리는 손은 움직임 안에서 박자(24% = 짝!)를 정해 두었으므로 일정한 속도(linear)로 돌립니다
  const duration = p.motion === "move" ? 1.3 : p.motion === "hold" ? GREET_WINDOW_MS / 1000 : p.motion.startsWith("clap") ? 1.5 : 1.6;
  const easing = p.motion === "hold" || p.motion.startsWith("clap") ? "linear" : "ease-out";
  return {
    left: p.x,
    top: p.y,
    // 조각의 가운데가 (x, y)에 오도록
    marginLeft: -p.size / 2,
    marginTop: -p.size / 2,
    fontSize: p.size,
    color: p.color,
    // 글자가 없는 조각 = 색 네모 (종이 조각·짧은 선), 하이파이브의 고리는 속이 빈 동그라미
    ...(p.glyph === "" &&
      p.motion === "clap-ring" && {
        width: p.size,
        height: p.size,
        borderRadius: "50%",
        border: `2px solid ${p.color}`,
      }),
    ...(p.glyph === "" &&
      p.motion !== "clap-ring" && {
      width: p.size,
      height: p.color === NAVY ? p.size * 4 : p.size * 1.4,
      borderRadius: 1,
      backgroundColor: p.color,
    }),
    ["--dx" as string]: `${p.dx ?? 0}px`,
    ["--dy" as string]: `${p.dy ?? 0}px`,
    ["--rot" as string]: `${p.rot ?? 0}deg`,
    ["--tilt" as string]: `${p.tilt ?? 0}deg`,
    animation: `emote-${p.motion} ${duration}s ${easing} ${p.delay ?? 0}s both`,
  };
}

/**
 * 효과 상자와 마지막으로 적어 둔 값.
 * ⚡ 매 장면 상자를 찾고 자리를 적으면 브라우저가 그만큼 화면 배치를 다시 확인합니다.
 *    찾은 상자를 기억해 두고, 값이 지난번과 같으면 적지 않습니다. (이름표의 remoteTagCache와 같은 방식)
 */
const effectCache = new Map<string, { el: HTMLElement; transform: string; visible: boolean }>();

function effectBox(id: string, elementId = effectElementId(id)) {
  let tag = effectCache.get(elementId);
  // 효과가 끝났다가 새로 생긴 경우: 예전 상자는 화면에서 빠졌으므로 새로 찾습니다
  if (tag && !tag.el.isConnected) {
    effectCache.delete(elementId);
    tag = undefined;
  }
  if (!tag) {
    const el = document.getElementById(elementId);
    if (!el) return null;
    tag = { el, transform: "", visible: false };
    // 끝난 효과(화면에서 빠진 상자)가 쌓이지 않게 가끔 정리합니다. 함께 효과는 매번 새 번호라 특히 필요합니다
    if (effectCache.size >= 32) for (const [key, old] of effectCache) if (!old.el.isConnected) effectCache.delete(key);
    effectCache.set(elementId, tag);
  }
  return tag;
}

/**
 * 한 사람의 효과를 화면 위 알맞은 자리로 옮깁니다. (3D 장면의 useFrame 안에서 부릅니다)
 * 감정표현 중이 아닌 사람이면 보관함 확인 한 번으로 끝납니다.
 * - point: 효과의 기준점(머리 위) 3D 좌표. ⚠️ 계산 과정에서 이 값을 고쳐 씁니다 (임시 좌표를 넘기세요)
 */
export function placeEmoteEffect(
  store: EmoteStore,
  id: string,
  point: THREE.Vector3,
  camera: THREE.Camera,
  size: { width: number; height: number },
) {
  if (!store.read(id)) return;
  const tag = effectBox(id);
  if (tag) moveBox(tag, point, camera, size);
}

/** 함께 효과 자리 계산용 임시 좌표 */
const BURST_POINT = new THREE.Vector3();

/**
 * 함께 효과들을 두 사람 사이 위쪽으로 옮깁니다. (Player.tsx의 useFrame에서 한 번 부릅니다)
 * 함께 효과가 없으면 배열 길이 확인 한 번으로 끝납니다.
 */
export function placeEmoteBursts(
  store: EmoteStore,
  camera: THREE.Camera,
  size: { width: number; height: number },
  heightAt: (x: number, z: number) => number,
) {
  const bursts = store.getBursts();
  for (let i = 0; i < bursts.length; i++) {
    const b = bursts[i];
    const elementId = burstElementId(b.key);
    const tag = effectBox(elementId, elementId);
    if (!tag) continue;
    BURST_POINT.set(b.x, heightAt(b.x, b.z) + BURST_HEIGHT, b.z);
    moveBox(tag, BURST_POINT, camera, size);
  }
}

/** 상자 하나를 3D 좌표(point)가 화면에 보이는 자리로 옮깁니다. ⚠️ point를 고쳐 씁니다 */
function moveBox(
  tag: { el: HTMLElement; transform: string; visible: boolean },
  point: THREE.Vector3,
  camera: THREE.Camera,
  size: { width: number; height: number },
) {
  point.project(camera); // -1~1 범위의 화면 좌표로 변환
  // 카메라 뒤쪽이거나 화면 밖이면 숨깁니다
  if (point.z > 1 || Math.abs(point.x) > 1.2 || Math.abs(point.y) > 1.2) {
    if (tag.visible) {
      tag.visible = false;
      tag.el.style.visibility = "hidden";
    }
    return;
  }
  // 💡 정수로 반올림하지 않고 소수점 첫째 자리까지 씁니다 (12.2 "걸을 때 손이 떨림" 피드백).
  //    반올림하면 걷는 동안 몇 장면 멈췄다 1px씩 툭툭 넘어가서, 매끄럽게 움직이는 캐릭터 위에서 떨려 보였습니다.
  //    (머리 위 😊 배지도 같은 이유로 같은 방식을 씁니다, hud/EmoteWheel.tsx)
  const x = ((point.x * 0.5 + 0.5) * size.width).toFixed(1);
  const y = ((-point.y * 0.5 + 0.5) * size.height).toFixed(1);
  const transform = `translate3d(${x}px, ${y}px, 0)`;
  if (transform !== tag.transform) {
    tag.transform = transform;
    tag.el.style.transform = transform;
  }
  if (!tag.visible) {
    tag.visible = true;
    tag.el.style.visibility = "visible";
  }
}
