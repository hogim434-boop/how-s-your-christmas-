// LINE state 도장(lineSignedState.ts) 테스트입니다.
import { describe, expect, it } from "vitest";
import { createSignedLineState, verifySignedLineState } from "./lineSignedState";
import { inviteFromState } from "./lineState";

const KEY = "test-secret";
const NOW = 1_800_000_000;

describe("도장 찍힌 state", () => {
  it("만든 state를 확인하면 같은 nonce가 나옵니다", () => {
    const { state, nonce } = createSignedLineState(KEY, NOW, null);
    expect(verifySignedLineState(KEY, state, NOW + 30)).toEqual({ nonce });
  });

  it("초대 코드를 실어도 확인되고, 초대 코드도 꺼낼 수 있습니다", () => {
    const { state, nonce } = createSignedLineState(KEY, NOW, "abc123");
    expect(verifySignedLineState(KEY, state, NOW)).toEqual({ nonce });
    expect(inviteFromState(state)).toBe("abc123");
  });

  it("LINE이 거절하지 않는 글자(영문·숫자·-·_)만 씁니다", () => {
    const { state, nonce } = createSignedLineState(KEY, NOW, "abc123");
    expect(state).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(nonce).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("다른 열쇠로 만든 state, 고친 state, 바꿔치기한 초대 코드는 거절합니다", () => {
    const { state } = createSignedLineState(KEY, NOW, "abc123");
    expect(verifySignedLineState("other-secret", state, NOW)).toBeNull();
    expect(verifySignedLineState(KEY, `${state.slice(0, 20)}x${state.slice(21)}`, NOW)).toBeNull();
    expect(verifySignedLineState(KEY, state.replace("abc123", "zzz999"), NOW)).toBeNull();
    expect(verifySignedLineState(KEY, "short", NOW)).toBeNull();
  });

  it("10분이 지났거나 미래 시각이면 거절합니다", () => {
    const { state } = createSignedLineState(KEY, NOW, null);
    expect(verifySignedLineState(KEY, state, NOW + 601)).toBeNull();
    expect(verifySignedLineState(KEY, state, NOW - 5)).toBeNull();
  });
});
