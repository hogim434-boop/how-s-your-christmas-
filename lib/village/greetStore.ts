// 함께 인사(하이파이브, Task 030)의 "지금 떠 있는 인사 요청들"을 담아 두는 보관함입니다.
//
// 💡 emoteStore.ts와 같은 방식입니다. 이 보관함은 "누가 넣었는지" 모릅니다.
//    내 버튼, 실시간 방송(useLiveWalk.ts), 개발용 가짜 주민(ghosts.ts)이 모두 같은 함수를 부릅니다.
// 💡 나는 늘 MY_EMOTE_ID("me")로 적습니다. 실시간 방송의 내 사용자 번호와 바꾸는 일은 useLiveWalk.ts가 합니다.
// 💡 하이파이브가 맺어지면 onHighfive로 알립니다. 두 캐릭터를 움직이고 효과를 띄우는 일은 화면(VillageView)이 합니다.

import { useSyncExternalStore } from "react";
import { MY_EMOTE_ID } from "./emotes";
import { GREET_WINDOW_MS, MAX_GREET_ACCEPTS, type Point } from "./greet";

/** 인사 요청 하나: 요청한 사람, 요청한 자리, 시작 시각, 받은 사람들 */
export type GreetRequest = { from: string; pos: Point; startedAt: number; accepts: string[] };
/** 화면 위쪽 카드에 보여 줄 요청 (다른 사람의 요청 중 가장 최근 것, 내가 아직 안 받았고 자리가 남은 것) */
export type GreetCard = { from: string; startedAt: number };
/** 맺어진 하이파이브: 요청한 사람과 자리, 받은 사람과 자리 */
export type Highfive = { from: string; fromPos: Point; by: string; byPos: Point };

export type GreetStore = {
  /** 내 인사 요청을 적습니다 (이미 떠 있던 내 요청은 새것으로 바뀝니다) */
  request: (pos: Point) => void;
  /** 다른 사람의 인사 요청을 받았을 때 */
  receiveRequest: (from: string, pos: Point) => void;
  /** 카드의 [하이파이브]를 눌렀을 때. 받을 수 있었으면 true (→ 받기 방송을 보내야 함) */
  accept: (from: string, myPos: Point) => boolean;
  /** 누군가(나 말고)의 받기 방송을 받았을 때. to = 누구의 요청인지 */
  receiveAccept: (by: string, to: string, pos: Point) => void;
  /** 한 사람의 지금 요청 (없거나 끝났으면 undefined) */
  read: (from: string) => GreetRequest | undefined;
  /** 지금 보여 줄 카드 (없으면 null). 바뀔 때만 새 값이 됩니다 */
  getCard: () => GreetCard | null;
  /** 카드가 바뀌거나 새 요청이 들어올 때 불러 줄 함수 등록 */
  subscribe: (listener: () => void) => () => void;
  /** 하이파이브가 맺어질 때마다 불러 줄 함수 등록 */
  onHighfive: (listener: (h: Highfive) => void) => () => void;
  /** 모두 지우고 타이머를 멈춥니다 (화면을 떠날 때) */
  clear: () => void;
};

/** now: 지금 시각을 주는 함수 (테스트에서 바꿔 끼웁니다) */
export function createGreetStore(now: () => number = () => Date.now()): GreetStore {
  const requests = new Map<string, GreetRequest>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const listeners = new Set<() => void>();
  const highfiveListeners = new Set<(h: Highfive) => void>();
  let card: GreetCard | null = null;

  const isOpen = (r: GreetRequest) => now() - r.startedAt < GREET_WINDOW_MS;

  /** 카드를 다시 고르고, 바뀌었으면 알립니다. force면 카드가 그대로여도 알립니다 (새 요청이 들어왔을 때) */
  const refresh = (force = false) => {
    let best: GreetRequest | null = null;
    for (const r of requests.values()) {
      if (r.from === MY_EMOTE_ID || !isOpen(r)) continue;
      if (r.accepts.includes(MY_EMOTE_ID) || r.accepts.length >= MAX_GREET_ACCEPTS) continue;
      if (!best || r.startedAt > best.startedAt) best = r;
    }
    const next = best && { from: best.from, startedAt: best.startedAt };
    if (next?.from !== card?.from || next?.startedAt !== card?.startedAt) card = next;
    else if (!force) return;
    listeners.forEach((listener) => listener());
  };

  /** 요청을 적고, 받을 수 있는 시간이 지나면 지웁니다 */
  const put = (from: string, pos: Point) => {
    requests.set(from, { from, pos, startedAt: now(), accepts: [] });
    clearTimeout(timers.get(from));
    timers.set(
      from,
      setTimeout(() => {
        timers.delete(from);
        requests.delete(from);
        refresh();
      }, GREET_WINDOW_MS),
    );
    // 내 요청은 카드로 뜨지 않아 카드가 그대로지만, 요청이 생긴 것은 알립니다 (개발용 가짜 주민이 내 요청을 알아채는 데 씀)
    refresh(true);
  };

  /** 받기를 적습니다. 맺어졌으면 하이파이브를 알립니다 */
  const addAccept = (by: string, to: string, pos: Point): boolean => {
    const r = requests.get(to);
    if (!r || by === to || !isOpen(r) || r.accepts.includes(by) || r.accepts.length >= MAX_GREET_ACCEPTS) return false;
    r.accepts.push(by);
    const h: Highfive = { from: r.from, fromPos: r.pos, by, byPos: pos };
    highfiveListeners.forEach((listener) => listener(h));
    refresh();
    return true;
  };

  return {
    request: (pos) => put(MY_EMOTE_ID, pos),
    receiveRequest: (from, pos) => {
      if (from === MY_EMOTE_ID) return;
      put(from, pos);
    },
    accept: (from, myPos) => addAccept(MY_EMOTE_ID, from, myPos),
    receiveAccept: (by, to, pos) => {
      if (by === MY_EMOTE_ID) return;
      addAccept(by, to, pos);
    },
    read: (from) => {
      const r = requests.get(from);
      return r && isOpen(r) ? r : undefined;
    },
    getCard: () => card,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onHighfive: (listener) => {
      highfiveListeners.add(listener);
      return () => highfiveListeners.delete(listener);
    },
    clear: () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
      requests.clear();
      refresh();
    },
  };
}

/** 지금 보여 줄 인사 요청 카드를 읽습니다. 카드가 바뀔 때만 다시 그려집니다 */
export function useGreetCard(store: GreetStore): GreetCard | null {
  return useSyncExternalStore(store.subscribe, store.getCard, store.getCard);
}
