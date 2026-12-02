// "누가 어떤 감정표현을 언제 시작했는지"를 담아 두는 보관함입니다. (Task 029)
//
// 💡 walkStore.ts·remoteStore.ts와 같은 방식입니다.
//    - 효과가 "생기거나 사라질 때"만 React에 알립니다 → 머리 주변 효과 상자만 다시 그립니다.
//    - 동작(팔다리 각도)은 3D가 매 장면 이 보관함을 직접 읽어 계산합니다. (React를 거치지 않음)
// 💡 이 보관함은 "누가 넣었는지" 모릅니다. 내 버튼, 실시간 방송, 개발용 가짜 주민이 모두 같은 play를 부릅니다.
//
// 💡 함께 효과 (Task 030): 하이파이브가 맺어진 두 사람이 가까이 있으면, 둘 사이 위쪽에 큰 🙌가 한 번 더 터집니다.
//    burst(x, z)로 넣습니다. (12.2: 예전 "가까이에서 같은 감정표현을 하면 저절로 맞장구" 기능은 폐기)

import { useSyncExternalStore } from "react";
import { EMOTES, emotePose, type EmotePose, type PoseKind } from "./emotes";
import { GREET_WINDOW_MS } from "./greet";

// 서버에서도 읽는 파일(lib/dummy/ghosts.ts)이 쓰므로 React가 없는 emotes.ts에 두고, 여기서 다시 내보냅니다
export { MY_EMOTE_ID } from "./emotes";

/** 한 사람의 감정표현을 보관함에 남겨 두는 시간(밀리초). 머리 주변 효과는 약 2.15초면 스스로 사라집니다 */
export const EMOTE_EFFECT_MS = 2400;

/** 함께 효과를 남겨 두는 시간(밀리초) */
export const BURST_MS = 2000;
/** 함께 효과를 동시에 보여 주는 수의 상한 (넘으면 오래된 것부터 지움. 화면 위 HTML 조각 수를 지키려고) */
export const MAX_BURSTS = 2;

/**
 * 한 사람의 감정표현.
 * - startedAt: 시작한 시각(performance.now 기준 밀리초) / seq: 몇 번째인지(같은 종류를 또 눌러도 새것으로 알아채는 표시)
 * - greet: 인사 요청을 보낸 안녕(Task 030). 머리 위에 손이 떠올라 받을 수 있는 5초 동안 기다립니다
 */
export type EmoteEntry = { kind: PoseKind; startedAt: number; seq: number; greet: boolean };

/** 함께 효과 하나: 터지는 자리(두 사람 사이 가운데), 시작 시각 */
export type EmoteBurst = { key: number; x: number; z: number; startedAt: number };

export type EmoteStore = {
  /** 감정표현을 시작합니다. 이미 하는 중이면 처음부터 다시. greet = 인사 요청(손이 떠서 5초 기다림) */
  play: (id: string, kind: PoseKind, opts?: { greet?: boolean }) => void;
  /** 함께 효과를 (x, z) 위쪽에 터뜨립니다 */
  burst: (x: number, z: number) => void;
  /** 한 사람의 지금 감정표현 (없으면 undefined). 3D가 매 장면 읽습니다 */
  read: (id: string) => EmoteEntry | undefined;
  /** 지금 효과가 떠 있는 사람들의 id. 누가 감정표현을 시작하거나 효과가 사라질 때만 새 배열로 바뀝니다 */
  getIds: () => readonly string[];
  /** 지금 떠 있는 함께 효과들. 생기거나 사라질 때만 새 배열로 바뀝니다 */
  getBursts: () => readonly EmoteBurst[];
  /** 효과가 바뀔 때 불러 줄 함수 등록 */
  subscribeIds: (listener: () => void) => () => void;
  /** 모두 지우고 타이머를 멈춥니다 (화면을 떠날 때) */
  clear: () => void;
};

const EMPTY: readonly string[] = [];
const NO_BURSTS: readonly EmoteBurst[] = [];

/** now: 지금 시각을 주는 함수 (테스트에서 바꿔 끼웁니다) */
export function createEmoteStore(now: () => number = () => performance.now()): EmoteStore {
  const entries = new Map<string, EmoteEntry>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  let bursts: readonly EmoteBurst[] = NO_BURSTS;
  const burstTimers = new Map<number, ReturnType<typeof setTimeout>>();
  let ids: readonly string[] = EMPTY;
  let seq = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());
  const notify = () => {
    ids = entries.size === 0 ? EMPTY : [...entries.keys()];
    emit();
  };

  return {
    play: (id, kind, opts) => {
      seq += 1;
      const greet = opts?.greet === true;
      entries.set(id, { kind, startedAt: now(), seq, greet });
      clearTimeout(timers.get(id));
      // 효과를 남겨 둘 시간이 지나면 지웁니다 (동작은 그 전에 끝납니다)
      timers.set(
        id,
        setTimeout(() => {
          timers.delete(id);
          if (entries.delete(id)) notify();
        }, Math.max(EMOTE_EFFECT_MS, EMOTES[kind].duration * 1000, greet ? GREET_WINDOW_MS : 0)),
      );
      // 이미 효과가 떠 있던 사람이어도 알립니다: 종류가 바뀌었을 수 있고, 효과가 처음부터 다시 터져야 하기 때문입니다
      notify();
    },
    burst: (x, z) => {
      seq += 1;
      const key = seq;
      let next = [...bursts, { key, x, z, startedAt: now() }];
      // 상한을 넘으면 가장 오래된 것을 뺍니다
      while (next.length > MAX_BURSTS) {
        clearTimeout(burstTimers.get(next[0].key));
        burstTimers.delete(next[0].key);
        next = next.slice(1);
      }
      bursts = next;
      burstTimers.set(
        key,
        setTimeout(() => {
          burstTimers.delete(key);
          const rest = bursts.filter((b) => b.key !== key);
          bursts = rest.length === 0 ? NO_BURSTS : rest;
          emit();
        }, BURST_MS),
      );
      emit();
    },
    read: (id) => entries.get(id),
    getIds: () => ids,
    getBursts: () => bursts,
    subscribeIds: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    clear: () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      burstTimers.forEach((timer) => clearTimeout(timer));
      burstTimers.clear();
      if (entries.size === 0 && bursts.length === 0) return;
      entries.clear();
      bursts = NO_BURSTS;
      notify();
    },
  };
}

/**
 * 한 사람의 "지금 이 순간" 감정표현 자세 (없거나 끝났으면 null). 3D가 매 장면 부릅니다.
 * 💡 시작 시각에서 지금까지 지난 시간으로 계산하므로, 화면 밖에 있던 주민도 돌아왔을 때 제 박자에 맞습니다.
 */
export function currentEmotePose(store: EmoteStore, id: string, nowMs: number): EmotePose | null {
  const entry = store.read(id);
  if (!entry) return null;
  return emotePose(entry.kind, (nowMs - entry.startedAt) / 1000);
}

/** 효과가 떠 있는 사람들의 id 목록을 읽습니다. 효과가 생기거나 바뀌거나 사라질 때만 다시 그려집니다 */
export function useEmoteIds(store: EmoteStore): readonly string[] {
  return useSyncExternalStore(store.subscribeIds, store.getIds, store.getIds);
}

/** 지금 떠 있는 함께 효과 목록을 읽습니다 */
export function useEmoteBursts(store: EmoteStore): readonly EmoteBurst[] {
  return useSyncExternalStore(store.subscribeIds, store.getBursts, store.getBursts);
}
