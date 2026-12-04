// LINE 로그인 임시 값(lineState.ts) 테스트입니다.
import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { decodeLineState, encodeLineState, inviteFromState, stateWithInvite } from "./lineState";

const value = { state: "s".repeat(32), nonce: "n".repeat(32), next: "/village/a", invite: null };

describe("lineState", () => {
  it("넣었다가 꺼내면 같은 값", () => {
    expect(decodeLineState(encodeLineState(value))).toEqual(value);
  });

  it("없거나 깨진 값, 너무 짧은 state는 null", () => {
    expect(decodeLineState(undefined)).toBeNull();
    expect(decodeLineState("not json")).toBeNull();
    expect(decodeLineState("123")).toBeNull();
    expect(decodeLineState(JSON.stringify({ ...value, state: "short" }))).toBeNull();
    expect(decodeLineState(JSON.stringify({ state: value.state }))).toBeNull();
  });

  it("next·invite가 글자가 아니면 비운다", () => {
    expect(decodeLineState(JSON.stringify({ ...value, next: 5, invite: ["a"] }))).toEqual({ ...value, next: null, invite: null });
  });
});

// 로그인 도중 브라우저가 바뀌어도 초대 코드를 되찾을 수 있는지 (12.4)
describe("state에 실은 초대 코드", () => {
  const random = randomBytes(24).toString("base64url");

  it("무작위 글자는 항상 32글자 (앞뒤를 나누는 기준)", () => {
    expect(random).toHaveLength(32);
  });

  it("붙였다가 다시 꺼내면 같은 초대 코드", () => {
    expect(inviteFromState(stateWithInvite(random, "Ab_3-x"))).toBe("Ab_3-x");
  });

  it("초대 코드가 없으면 무작위 글자 그대로, 꺼내도 null", () => {
    expect(stateWithInvite(random, null)).toBe(random);
    expect(inviteFromState(random)).toBeNull();
  });

  it("이상한 글자가 섞이면 null", () => {
    expect(inviteFromState(`${random}abc/def`)).toBeNull();
    expect(inviteFromState(null)).toBeNull();
  });
});
