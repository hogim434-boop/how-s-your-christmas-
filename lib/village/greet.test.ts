import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GREET_WINDOW_MS, MAX_GREET_ACCEPTS, parseGreet, parseGreetOk } from "./greet";
import { createGreetStore, type Highfive } from "./greetStore";
import { MY_EMOTE_ID } from "./emotes";

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const P = { x: 1, z: 2 };

describe("parseGreet·parseGreetOk (받은 인사 방송 확인)", () => {
  it("올바른 방송은 받아들인다", () => {
    expect(parseGreet({ id: A, x: 1, z: 2 }, 10)).toEqual({ id: A, x: 1, z: 2 });
    expect(parseGreetOk({ id: A, to: B, x: 1, z: 2 }, 10)).toEqual({ id: A, to: B, x: 1, z: 2 });
  });
  it("이상한 id·자리 없음·마을 밖 자리·자기 요청을 자기가 받은 것은 버린다", () => {
    expect(parseGreet(null, 10)).toBeNull();
    expect(parseGreet({ id: "me", x: 1, z: 2 }, 10)).toBeNull();
    expect(parseGreet({ id: A, x: 1 }, 10)).toBeNull();
    expect(parseGreet({ id: A, x: 50, z: 0 }, 10)).toBeNull();
    expect(parseGreetOk({ id: A, to: "x", x: 1, z: 2 }, 10)).toBeNull();
    expect(parseGreetOk({ id: A, to: A, x: 1, z: 2 }, 10)).toBeNull();
  });
});

describe("greetStore (함께 인사 보관함)", () => {
  let clock = 0;
  beforeEach(() => {
    vi.useFakeTimers();
    clock = 100000;
  });
  afterEach(() => vi.useRealTimers());
  const make = () => createGreetStore(() => clock);
  const tick = (ms: number) => {
    clock += ms;
    vi.advanceTimersByTime(ms);
  };

  it("다른 사람의 요청을 받으면 카드가 뜨고, 5초가 지나면 사라진다", () => {
    const store = make();
    store.receiveRequest(A, P);
    expect(store.getCard()).toMatchObject({ from: A });
    tick(GREET_WINDOW_MS);
    expect(store.getCard()).toBeNull();
    // 시간이 지난 요청은 받을 수 없다
    expect(store.accept(A, P)).toBe(false);
  });

  it("내 요청은 카드로 뜨지 않고, 5초 동안 열려 있다", () => {
    const store = make();
    store.request(P);
    expect(store.getCard()).toBeNull();
    expect(store.read(MY_EMOTE_ID)).toBeDefined();
    tick(GREET_WINDOW_MS);
    expect(store.read(MY_EMOTE_ID)).toBeUndefined();
  });

  it("카드의 하이파이브를 누르면 하이파이브가 맺어지고 카드가 사라진다 (한 번만)", () => {
    const store = make();
    const done: Highfive[] = [];
    store.onHighfive((h) => done.push(h));
    store.receiveRequest(A, P);
    expect(store.accept(A, { x: 3, z: 4 })).toBe(true);
    expect(done).toEqual([{ from: A, fromPos: P, by: MY_EMOTE_ID, byPos: { x: 3, z: 4 } }]);
    expect(store.getCard()).toBeNull();
    expect(store.accept(A, P)).toBe(false);
    expect(done).toHaveLength(1);
  });

  it("누군가 내 요청을 받으면 하이파이브가 맺어진다", () => {
    const store = make();
    const done: Highfive[] = [];
    store.onHighfive((h) => done.push(h));
    store.request(P);
    store.receiveAccept(A, MY_EMOTE_ID, { x: 5, z: 5 });
    expect(done).toEqual([{ from: MY_EMOTE_ID, fromPos: P, by: A, byPos: { x: 5, z: 5 } }]);
  });

  it(`한 요청은 ${MAX_GREET_ACCEPTS}명까지 받을 수 있고, 다 차면 다른 사람 카드에서도 사라진다`, () => {
    const store = make();
    const done: Highfive[] = [];
    store.onHighfive((h) => done.push(h));
    store.receiveRequest(A, P);
    for (let i = 0; i < MAX_GREET_ACCEPTS + 1; i++) store.receiveAccept(`user-${i}`, A, P);
    expect(done).toHaveLength(MAX_GREET_ACCEPTS);
    expect(store.getCard()).toBeNull();
    expect(store.accept(A, P)).toBe(false);
  });

  it("여러 요청이 오면 가장 최근 것 한 장만 보인다", () => {
    const store = make();
    store.receiveRequest(A, P);
    tick(1000);
    store.receiveRequest(B, P);
    expect(store.getCard()).toMatchObject({ from: B });
    store.accept(B, P);
    // B를 받으면 아직 시간이 남은 A가 다시 보인다
    expect(store.getCard()).toMatchObject({ from: A });
    store.clear();
    expect(store.getCard()).toBeNull();
  });
});
