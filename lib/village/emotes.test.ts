import { describe, expect, it } from "vitest";
import { EMOTES, EMOTE_KINDS, MAX_VISIBLE_SPREAD, emotePose, isEmoteKind, parseEmote, type PoseKind } from "./emotes";

/** 메뉴의 감정표현 + 하이파이브 (Task 030) */
const POSE_KINDS: PoseKind[] = [...EMOTE_KINDS, "highfive"];

const USER = "00000000-0000-4000-8000-000000000001";

/** 동작 하나를 0.01초 간격으로 훑어 본 자세들 */
function samples(kind: PoseKind) {
  const out = [];
  for (let t = 0; t < EMOTES[kind].duration; t += 0.01) out.push({ t, p: emotePose(kind, t)! });
  return out;
}

describe("emotePose (감정표현 자세)", () => {
  it.each(POSE_KINDS)("%s: 시작 전·끝난 뒤에는 null, 그 사이에는 자세가 있다", (kind) => {
    const d = EMOTES[kind].duration;
    expect(emotePose(kind, -0.01)).toBeNull();
    expect(emotePose(kind, d)).toBeNull();
    expect(emotePose(kind, Number.NaN)).toBeNull();
    expect(emotePose(kind, d / 2)).not.toBeNull();
  });

  it.each(POSE_KINDS)("%s: 시작과 끝은 기본자세에 가깝다 (뚝 끊기지 않음)", (kind) => {
    const d = EMOTES[kind].duration;
    const start = emotePose(kind, 0)!;
    const end = emotePose(kind, d - 0.001)!;
    expect(start.weight).toBe(0);
    expect(end.weight).toBeLessThan(0.01);
    // 높이·늘어남은 섞지 않고 그대로 더하므로, 레시피 자체가 시작·끝에 0이어야 함
    for (const p of [start, end]) {
      expect(Math.abs(p.lift)).toBeLessThan(0.02);
      expect(Math.abs(p.stretch)).toBeLessThan(0.02);
    }
    expect(emotePose(kind, d / 2)!.weight).toBe(1);
  });

  it.each(POSE_KINDS)("%s: 값이 모두 유한하고, 몸이 지나치게 찌그러지거나 기울지 않는다", (kind) => {
    for (const { p } of samples(kind)) {
      for (const v of Object.values(p)) expect(Number.isFinite(v)).toBe(true);
      expect(Math.abs(p.stretch)).toBeLessThanOrEqual(0.2);
      expect(Math.abs(p.bow)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(p.sway)).toBeLessThanOrEqual(0.2);
      expect(p.lift).toBeGreaterThanOrEqual(0);
    }
  });

  it("안녕: 오른팔을 옆으로 들고(머리 밖으로 보이게) 흔든다", () => {
    const a = emotePose("hello", 0.5)!;
    const b = emotePose("hello", 0.8)!;
    expect(a.rightSpread).toBeGreaterThan(0.5);
    expect(a.leftSpread).toBe(0);
    expect(a.rightSpread).not.toBeCloseTo(b.rightSpread, 2);
  });

  it("축하: 웅크렸다가(납작) 뛰어오르며 길쭉해지고, 팔은 V자로 벌린다", () => {
    const all = samples("party");
    const crouch = all.find(({ t }) => t > 0.2 && t < 0.25)!.p;
    expect(crouch.stretch).toBeLessThan(-0.1);
    expect(crouch.lift).toBe(0);
    const peak = all.reduce((best, s) => (s.p.lift > best.p.lift ? s : best));
    expect(peak.p.lift).toBeGreaterThan(0.5);
    expect(peak.p.leftSpread).toBeGreaterThan(1);
    expect(peak.p.rightSpread).toBeGreaterThan(1);
  });

  it("추워: 몸을 움츠리고(납작) 두 팔로 감싼다(안쪽으로 모음)", () => {
    const p = emotePose("cold", 0.9)!;
    expect(p.stretch).toBeLessThan(0);
    expect(p.leftSpread).toBeLessThan(0);
    expect(p.rightSpread).toBeLessThan(0);
  });
});

describe("parseEmote (받은 감정표현 방송 확인)", () => {
  it("올바른 방송은 받아들인다", () => {
    expect(parseEmote({ id: USER, k: "hello", x: 1, z: -2 }, 20)).toEqual({ id: USER, kind: "hello", x: 1, z: -2 });
  });

  it("모르는 종류·이상한 id·자리 없음·마을 밖 자리는 버린다", () => {
    expect(parseEmote({ id: USER, k: "dance", x: 0, z: 0 }, 20)).toBeNull();
    expect(parseEmote({ id: "me", k: "hello", x: 0, z: 0 }, 20)).toBeNull();
    expect(parseEmote({ id: USER, k: "hello" }, 20)).toBeNull();
    expect(parseEmote({ id: USER, k: "hello", x: "1", z: 0 }, 20)).toBeNull();
    expect(parseEmote({ id: USER, k: "hello", x: Infinity, z: 0 }, 20)).toBeNull();
    expect(parseEmote({ id: USER, k: "hello", x: 100, z: 0 }, 20)).toBeNull();
    expect(parseEmote(null, 20)).toBeNull();
  });

  it("isEmoteKind: 목록에 있는 이름만", () => {
    expect(isEmoteKind("party")).toBe(true);
    // 12.2에 삭제한 🙇 고마워: 예전 화면이 보내도 받지 않습니다
    expect(isEmoteKind("thanks")).toBe(false);
    expect(isEmoteKind("toString")).toBe(false);
    expect(isEmoteKind(undefined)).toBe(false);
  });
});

describe("축하와 놀람이 달라 보이는지 (12.2 피드백)", () => {
  it("축하는 높이 뛰고, 놀람은 뛰지 않고(높이 0) 뒤로 젖힌다", () => {
    let partyTop = 0;
    for (let t = 0; t < EMOTES.party.duration; t += 0.02) partyTop = Math.max(partyTop, emotePose("party", t)!.lift);
    expect(partyTop).toBeGreaterThan(0.5);
    for (let t = 0; t < EMOTES.wow.duration; t += 0.02) expect(emotePose("wow", t)!.lift).toBe(0);
    expect(emotePose("wow", 0.15)!.bow).toBeLessThan(-0.2);
  });
});

describe("하이파이브 (Task 030)", () => {
  it("뛰어오르는 동안 오른손을 머리 위쪽으로 높이 든다 (몸은 돌리지 않음)", () => {
    const mid = emotePose("highfive", 0.4)!;
    expect(mid.lift).toBeGreaterThan(0.2);
    expect(mid.rightSpread).toBeGreaterThan(1.1);
    expect(isEmoteKind("highfive")).toBe(false);
  });
});

describe("손이 머리 뒤로 숨지 않음 (12.2 피드백)", () => {
  it("모든 동작에서 팔을 옆으로 너무 높이(모델 기본 48°와 합쳐 125° 넘게) 들지 않는다", () => {
    for (const kind of [...EMOTE_KINDS, "highfive"] as const) {
      for (let t = 0; t < EMOTES[kind].duration; t += 0.02) {
        const p = emotePose(kind, t)!;
        expect(p.leftSpread).toBeLessThanOrEqual(MAX_VISIBLE_SPREAD);
        expect(p.rightSpread).toBeLessThanOrEqual(MAX_VISIBLE_SPREAD);
      }
    }
  });
});
