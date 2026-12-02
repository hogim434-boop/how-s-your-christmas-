import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BURST_MS,
  EMOTE_EFFECT_MS,
  MAX_BURSTS,
  MY_EMOTE_ID,
  createEmoteStore,
  currentEmotePose,
} from "./emoteStore";

describe("emoteStore (감정표현 보관함)", () => {
  let clock = 0;
  const now = () => clock;

  beforeEach(() => {
    vi.useFakeTimers();
    clock = 1000;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("play하면 효과 목록에 들어가고, 정해진 시간 뒤 사라진다", () => {
    const store = createEmoteStore(now);
    const listener = vi.fn();
    store.subscribeIds(listener);
    store.play(MY_EMOTE_ID, "hello");
    expect(store.getIds()).toEqual([MY_EMOTE_ID]);
    expect(listener).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(EMOTE_EFFECT_MS - 1);
    expect(store.getIds()).toEqual([MY_EMOTE_ID]);
    vi.advanceTimersByTime(1);
    expect(store.getIds()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("같은 사람이 또 누르면 처음부터 다시 (번호가 바뀌고, 사라지는 시각도 늦춰짐)", () => {
    const store = createEmoteStore(now);
    store.play("a", "hello");
    const first = store.read("a")!;
    vi.advanceTimersByTime(1500);
    clock += 1500;
    store.play("a", "like");
    const second = store.read("a")!;
    expect(second.seq).not.toBe(first.seq);
    expect(second.kind).toBe("like");
    expect(second.startedAt).toBe(2500);
    // 첫 번째 것의 타이머로 지워지지 않음
    vi.advanceTimersByTime(EMOTE_EFFECT_MS - 1);
    expect(store.read("a")).toBeDefined();
    vi.advanceTimersByTime(1);
    expect(store.read("a")).toBeUndefined();
  });

  it("목록 배열은 바뀔 때만 새로 만든다 (React가 불필요하게 다시 그리지 않게)", () => {
    const store = createEmoteStore(now);
    const empty = store.getIds();
    expect(store.getIds()).toBe(empty);
    store.play("a", "party");
    const one = store.getIds();
    expect(store.getIds()).toBe(one);
  });

  it("currentEmotePose: 시작 시각에서 지난 시간으로 자세를 계산한다", () => {
    const store = createEmoteStore(now);
    expect(currentEmotePose(store, "a", clock)).toBeNull();
    store.play("a", "thanks");
    expect(currentEmotePose(store, "a", clock)!.weight).toBe(0);
    expect(currentEmotePose(store, "a", clock + 800)!.weight).toBe(1);
    // 동작이 끝난 뒤(효과는 아직 남아 있어도)에는 자세 없음
    expect(currentEmotePose(store, "a", clock + 2000)).toBeNull();
  });

  it("clear하면 모두 지우고 타이머도 멈춘다", () => {
    const store = createEmoteStore(now);
    const listener = vi.fn();
    store.play("a", "hello");
    store.play("b", "party");
    store.subscribeIds(listener);
    store.clear();
    expect(store.getIds()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(EMOTE_EFFECT_MS);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("함께 효과 burst (Task 030)", () => {
  it("터뜨리면 생기고, 정해진 시간이 지나면 사라진다", () => {
    vi.useFakeTimers();
    const store = createEmoteStore(() => Date.now());
    const listener = vi.fn();
    store.subscribeIds(listener);
    store.burst(1, 2);
    expect(store.getBursts()).toHaveLength(1);
    expect(store.getBursts()[0]).toMatchObject({ x: 1, z: 2 });
    expect(listener).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(BURST_MS);
    expect(store.getBursts()).toHaveLength(0);
    expect(listener).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it(`동시에 ${MAX_BURSTS}개까지 (넘으면 오래된 것부터 빠짐)`, () => {
    vi.useFakeTimers();
    const store = createEmoteStore(() => Date.now());
    for (let i = 0; i < MAX_BURSTS + 1; i++) store.burst(i, 0);
    const bursts = store.getBursts();
    expect(bursts).toHaveLength(MAX_BURSTS);
    expect(bursts[0].x).toBe(1);
    store.clear();
    expect(store.getBursts()).toHaveLength(0);
    vi.useRealTimers();
  });
});
