// 서명 든 로그인 state 테스트: 쿠키 없이도 "우리 서버가 방금 만든 state"인지 확인할 수 있는지 (12.14)
import { describe, expect, it } from "vitest";
import { inviteFromState, nextFromState, stateTail, stateWithInvite } from "./lineState";
import { newSignedRandom, nonceForState, SIGNED_RANDOM_LENGTH, SIGNED_STATE_MAX_AGE, verifySignedState } from "./signedState";

const SECRET = "test-secret";
const NOW = 1_797_000_000;

describe("서명 든 state", () => {
  it("예전 state와 같은 32글자, 영문·숫자·-·_ 만 쓴다 (초대 코드 붙이기 규칙 그대로)", () => {
    for (let i = 0; i < 50; i += 1) {
      const random = newSignedRandom(SECRET, "line", null, NOW);
      expect(random).toHaveLength(32);
      expect(random).toHaveLength(SIGNED_RANDOM_LENGTH);
      expect(random).toMatch(/^[A-Za-z0-9_-]+$/);
    }
  });

  it("방금 만든 state는 통과하고, 초대 코드도 그대로 꺼낼 수 있다", () => {
    const state = stateWithInvite(newSignedRandom(SECRET, "line", "Ab_3-x", NOW), "Ab_3-x");
    expect(verifySignedState(SECRET, "line", state, NOW + 30)).toBe(true);
    expect(inviteFromState(state)).toBe("Ab_3-x");
    const plain = newSignedRandom(SECRET, "google", null, NOW);
    expect(verifySignedState(SECRET, "google", plain, NOW)).toBe(true);
  });

  it("10분이 지나면 거부한다", () => {
    const state = newSignedRandom(SECRET, "line", null, NOW);
    expect(verifySignedState(SECRET, "line", state, NOW + SIGNED_STATE_MAX_AGE)).toBe(true);
    expect(verifySignedState(SECRET, "line", state, NOW + SIGNED_STATE_MAX_AGE + 1)).toBe(false);
  });

  it("초대 코드를 바꾸거나 떼거나 붙이면 거부한다", () => {
    const random = newSignedRandom(SECRET, "line", "villageA", NOW);
    expect(verifySignedState(SECRET, "line", stateWithInvite(random, "villageB"), NOW)).toBe(false);
    expect(verifySignedState(SECRET, "line", random, NOW)).toBe(false);
    const noInvite = newSignedRandom(SECRET, "line", null, NOW);
    expect(verifySignedState(SECRET, "line", stateWithInvite(noInvite, "villageA"), NOW)).toBe(false);
  });

  it("다른 로그인 수단·다른 비밀 값·아무 글자·한 글자 바뀐 값은 거부한다", () => {
    const state = newSignedRandom(SECRET, "line", null, NOW);
    expect(verifySignedState(SECRET, "kakao", state, NOW)).toBe(false);
    expect(verifySignedState("other-secret", "line", state, NOW)).toBe(false);
    expect(verifySignedState(SECRET, "line", "a".repeat(32), NOW)).toBe(false);
    expect(verifySignedState(SECRET, "line", "short", NOW)).toBe(false);
    expect(verifySignedState(SECRET, "line", "", NOW)).toBe(false);
    expect(verifySignedState(SECRET, "line", `${state.slice(0, 31)}!`, NOW)).toBe(false);
    const flipped = (state[8] === "A" ? "B" : "A") + "";
    expect(verifySignedState(SECRET, "line", state.slice(0, 8) + flipped + state.slice(9), NOW)).toBe(false);
  });

  it("nonce는 같은 state면 같고, state가 다르면 다르다", () => {
    const a = newSignedRandom(SECRET, "line", null, NOW);
    const b = newSignedRandom(SECRET, "line", null, NOW);
    expect(nonceForState(SECRET, a)).toBe(nonceForState(SECRET, a));
    expect(nonceForState(SECRET, a)).not.toBe(nonceForState(SECRET, b));
    expect(nonceForState(SECRET, a)).toHaveLength(32);
  });
});

// 쿠키가 없는 탭으로 돌아와도, 초대받은 사람이 로그인 전에 고른 옷을 잃지 않는지 (12.14)
describe("state에 실은 옷", () => {
  const parts = "girl.wavy.brown.cardigan.pink.skirt.navy.mitten.red.muffler.cream.boots.brown";
  const next = `/invite/Ab_3-x/join?p=${parts}`;

  it("옷을 붙였다가 꺼내면 같은 입주 주소, 초대 코드도 그대로", () => {
    const tail = stateTail("Ab_3-x", next);
    const state = newSignedRandom(SECRET, "line", tail, NOW) + tail;
    expect(verifySignedState(SECRET, "line", state, NOW)).toBe(true);
    expect(inviteFromState(state)).toBe("Ab_3-x");
    expect(nextFromState(state)).toBe(next);
  });

  it("펫까지 14칸이어도 된다", () => {
    const tail = stateTail("Ab_3-x", `${next}.dog`);
    expect(nextFromState("r".repeat(32) + tail)).toBe(`${next}.dog`);
  });

  it("옷이 없거나, 다른 초대의 주소이거나, 모양이 이상하면 초대 코드만 붙인다", () => {
    expect(stateTail("Ab_3-x", null)).toBe("Ab_3-x");
    expect(stateTail("Ab_3-x", "/village/abc")).toBe("Ab_3-x");
    expect(stateTail("Ab_3-x", `/invite/other/join?p=${parts}`)).toBe("Ab_3-x");
    expect(stateTail("Ab_3-x", "/invite/Ab_3-x/join?p=girl.wavy")).toBe("Ab_3-x");
    expect(stateTail(null, next)).toBe("");
    expect(nextFromState("r".repeat(32) + "Ab_3-x")).toBeNull();
  });

  it("옷을 바꿔치기하면 서명이 맞지 않는다", () => {
    const tail = stateTail("Ab_3-x", next);
    const state = newSignedRandom(SECRET, "line", tail, NOW) + tail;
    expect(verifySignedState(SECRET, "line", state.replace("girl", "boy"), NOW)).toBe(false);
  });

  it("옷 모양이 깨진 state에서는 초대 코드도 꺼내지 않는다", () => {
    expect(inviteFromState("r".repeat(32) + "Ab_3-x.girl..wavy")).toBeNull();
  });
});
