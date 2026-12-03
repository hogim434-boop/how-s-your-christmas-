// 개발용 "가짜 주민"을 보관함에 넣어 주는 곳입니다. (Task 025-2)
// 주소에 ?ghosts=5 를 붙이면 다른 주민 5명이 접속해 있는 것처럼 보이고, &ghostwalk=1 이면 걸어 다닙니다.
// 실시간 통신 없이 "다른 주민 그리기"를 확인하고, 몇 명까지 그려도 느려지지 않는지 잴 때 씁니다.
// &ghostemote=1 이면 몇 초마다 감정표현(Task 029)도 하고, 함께 인사(Task 030)도 시험할 수 있습니다:
//   - 내가 👋 안녕으로 인사 요청을 보내면, 절반 확률로 가짜 주민 한 명이 1~2초 뒤 하이파이브를 받습니다
//     (&ghostaccept=2 처럼 쓰면 그 수만큼의 가짜 주민이 0.7초 간격으로 반드시 받습니다. 여럿이 하이파이브할 때 확인용)
//   - 가짜 주민도 12~20초마다 한 번씩 인사 요청을 보내, 위쪽 카드를 직접 눌러 볼 수 있습니다
//
// 💡 난수는 Math.random이 아니라 "시드가 같으면 늘 같은 수열"을 주는 함수를 씁니다.
//    → 잴 때마다 같은 자리에서 시작해서 결과를 비교할 수 있습니다.

import { resolveCollisions, type Circle, type Point } from "@/lib/village/collision";
import type { RemoteStore } from "@/lib/village/remoteStore";
import { EMOTE_KINDS, MY_EMOTE_ID } from "@/lib/village/emotes";
// ⚠️ emoteStore.ts·greetStore.ts에서는 "타입"만 가져옵니다. 이 파일은 서버에서도 읽히는데, 두 파일은 React 기능을 써서 서버에서 읽을 수 없습니다
import type { EmoteStore } from "@/lib/village/emoteStore";
import type { GreetStore } from "@/lib/village/greetStore";
import { BODY_RADIUS } from "@/lib/village/walker";

/** 가짜 주민 수의 최댓값. 목표 상한(25명, Task 026)보다 조금 넉넉하게 두어 그 너머도 재 볼 수 있게 합니다 */
export const MAX_GHOSTS = 30;

/** 가짜 주민 이름 */
const GHOST_NAMES = [
  "하은", "さくら", "민준", "はると", "서연", "ひなた", "지우", "りん", "도윤", "あおい",
  "수아", "そうた", "예린", "みお", "현우", "ゆな", "지안", "れん", "소라",
  "ゆい", "시우", "かいと", "채원", "めい", "준서", "こはる", "다은", "りく", "유나", "つむぎ",
];

export const ghostId = (i: number) => `ghost-${i + 1}`;

/** 가짜 주민의 id → 이름 목록 (이름표용) */
export function ghostNames(count: number): Record<string, string> {
  const names: Record<string, string> = {};
  for (let i = 0; i < Math.min(count, MAX_GHOSTS); i++) names[ghostId(i)] = GHOST_NAMES[i % GHOST_NAMES.length];
  return names;
}

/** 시드가 같으면 항상 같은 수열을 돌려주는 작은 난수 함수 (mulberry32) */
function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 가짜 주민이 서 있거나 걸어갈 범위: 광장 둘레 (가운데에서 이 거리 사이) */
const MIN_RADIUS = 4.5;
const MAX_RADIUS = 14;

interface GhostOptions {
  store: RemoteStore;
  /** 가짜 주민 수 (0~MAX_GHOSTS) */
  count: number;
  /** true면 2~5초마다 새 목표를 줘서 걸어 다니게 합니다 */
  walk: boolean;
  /** 마을의 장애물과 경계 (서 있는 자리가 집·트리 안이 되지 않게) */
  obstacles: Circle[];
  boundsRadius: number;
  /** 주면 가짜 주민이 3~8초마다 무작위 감정표현을 합니다 */
  emoteStore?: EmoteStore;
  /** 주면 가짜 주민이 함께 인사(Task 030)를 주고받습니다 (emoteStore도 함께 줘야 손을 흔듭니다) */
  greetStore?: GreetStore;
  /** 내 인사 요청을 반드시 받는 가짜 주민 수 (0~3). 0이면 절반 확률로 한 명 */
  greetAccepts?: number;
  /** 걷는 길을 정하는 난수의 시드. 같은 시드면 늘 같은 길 (기본 20261225) */
  seed?: number;
}

/** 가짜 주민을 보관함에 넣습니다. 돌려받은 함수를 부르면 모두 빼고 멈춥니다 */
export function startGhosts({ store, count, walk, obstacles, boundsRadius, emoteStore, greetStore, greetAccepts = 0, seed = 20261225 }: GhostOptions): () => void {
  const n = Math.max(0, Math.min(MAX_GHOSTS, Math.floor(count)));
  const random = seededRandom(seed);
  const maxRadius = Math.max(MIN_RADIUS + 1, Math.min(MAX_RADIUS, boundsRadius - 1.5));
  const randomPoint = (): Point => {
    const angle = random() * Math.PI * 2;
    const radius = MIN_RADIUS + random() * (maxRadius - MIN_RADIUS);
    return resolveCollisions({ x: Math.sin(angle) * radius, z: Math.cos(angle) * radius }, obstacles, boundsRadius, BODY_RADIUS);
  };

  const timers: ReturnType<typeof setTimeout>[] = [];
  const emoteTimers: ReturnType<typeof setTimeout>[] = [];
  // 가짜 주민마다 지금 서 있다고 알려 둔 자리 (인사 요청·하이파이브의 자리로 씁니다)
  const spots: Point[] = [];
  for (let i = 0; i < n; i++) {
    const id = ghostId(i);
    // 지금 서 있다고 알려 둔 자리 (새 목표를 줄 때 "여기서 출발"로 함께 보냅니다)
    let at = randomPoint();
    spots[i] = at;
    store.upsert(id, { x: at.x, z: at.z, tx: at.x, tz: at.z });
    if (emoteStore) {
      const emote = () => {
        emoteStore.play(id, EMOTE_KINDS[Math.floor(random() * EMOTE_KINDS.length)]);
        emoteTimers[i] = setTimeout(emote, 3000 + random() * 5000);
      };
      emoteTimers[i] = setTimeout(emote, 500 + random() * 4000);
    }
    if (!walk) continue;
    const wander = () => {
      const to = randomPoint();
      store.upsert(id, { x: at.x, z: at.z, tx: to.x, tz: to.z });
      at = to;
      spots[i] = to;
      timers[i] = setTimeout(wander, 2000 + random() * 3000);
    };
    timers[i] = setTimeout(wander, 300 + random() * 2000);
  }
  // 함께 인사 (Task 030)
  const greetTimers: ReturnType<typeof setTimeout>[] = [];
  let unsubscribe: (() => void) | undefined;
  if (greetStore && n > 0) {
    // 내 인사 요청을 알아채면: 절반 확률로 무작위 가짜 주민 한 명이 1~2초 뒤 받습니다
    let myRequestAt = -1;
    unsubscribe = greetStore.subscribe(() => {
      const mine = greetStore.read(MY_EMOTE_ID);
      if (!mine || mine.startedAt === myRequestAt) return;
      myRequestAt = mine.startedAt;
      if (greetAccepts > 0) {
        // 서로 다른 가짜 주민이 1초 뒤부터 0.7초 간격으로 차례로 받습니다
        for (let k = 0; k < Math.min(greetAccepts, n); k++) {
          greetTimers.push(setTimeout(() => greetStore.receiveAccept(ghostId(k), MY_EMOTE_ID, spots[k]), 1000 + k * 700));
        }
        return;
      }
      if (random() < 0.5) return;
      const i = Math.floor(random() * n);
      greetTimers.push(setTimeout(() => greetStore.receiveAccept(ghostId(i), MY_EMOTE_ID, spots[i]), 1000 + random() * 1000));
    });
    // 가짜 주민도 가끔 인사 요청을 보냅니다 (카드를 눌러 보는 시험용)
    const ask = () => {
      const i = Math.floor(random() * n);
      emoteStore?.play(ghostId(i), "hello", { greet: true });
      greetStore.receiveRequest(ghostId(i), spots[i]);
      greetTimers.push(setTimeout(ask, 12000 + random() * 8000));
    };
    greetTimers.push(setTimeout(ask, 3000 + random() * 3000));
  }
  return () => {
    unsubscribe?.();
    greetTimers.forEach((timer) => clearTimeout(timer));
    timers.forEach((timer) => clearTimeout(timer));
    emoteTimers.forEach((timer) => clearTimeout(timer));
    for (let i = 0; i < n; i++) store.remove(ghostId(i));
  };
}
