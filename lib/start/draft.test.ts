import { describe, expect, it } from "vitest";
import { BASE_DEFAULTS, DEFAULT_PARTS } from "@/lib/character/parts";
import { safeNextPath } from "@/lib/auth/next";
import { draftFinishPath, draftFromNext, draftQuery, inviteJoinPath, parseDraft, parsePartsParam, partsParam, type StartDraft } from "./draft";

const draft: StartDraft = {
  kind: "couple",
  parts: { ...BASE_DEFAULTS.boy, top: "hoodie", topColor: "green", scarf: "muffler" },
  visitor: "0f8fad5b-d9cb-469f-a165-70867728950e",
  nonce: "a1b2c3d4",
};

const read = (query: string) => {
  const params = new URLSearchParams(query);
  return parseDraft((name) => params.get(name));
};

describe("draft (로그인 전에 고른 값)", () => {
  it("주소로 바꿨다가 다시 읽으면 같은 값", () => {
    expect(read(draftQuery(draft))).toEqual(draft);
  });

  it("화면 언어(l)도 주소로 오가고, 없거나 모르는 값이면 빠짐", () => {
    expect(read(draftQuery({ ...draft, locale: "ko" }))?.locale).toBe("ko");
    expect(read(draftQuery(draft))?.locale).toBeUndefined();
    const q = new URLSearchParams(draftQuery(draft));
    q.set("l", "fr");
    expect(read(q.toString())?.locale).toBeUndefined();
    expect(draftFromNext(draftFinishPath({ ...draft, locale: "en" }))?.locale).toBe("en");
  });

  it("친구 마을은 k=f", () => {
    expect(read(draftQuery({ ...draft, kind: "friends" }))?.kind).toBe("friends");
  });

  it("돌아갈 주소는 안전한 주소 검사를 통과하고 300자 안", () => {
    const path = draftFinishPath(draft);
    expect(safeNextPath(path)).toBe(path);
    expect(path.length).toBeLessThan(300);
  });

  it("값이 빠지거나 이상하면 null", () => {
    expect(read("")).toBeNull();
    expect(read("k=x&p=a&v=b&n=c")).toBeNull();
    const q = new URLSearchParams(draftQuery(draft));
    q.set("p", "girl.wavy");
    expect(read(q.toString())).toBeNull();
    q.set("p", draftQuery(draft).split("p=")[1].split("&")[0].replace("girl", "<b>"));
    q.set("v", "<script>");
    expect(read(q.toString())).toBeNull();
  });

  it("없는 옷이 섞이면 기본 모습", () => {
    const q = new URLSearchParams(draftQuery(draft));
    q.set("p", "boy.spiky.chocolate.tuxedo.red.shorts.navy.none.red.none.red.loafer.black");
    expect(read(q.toString())?.parts).toEqual(DEFAULT_PARTS);
  });
});

describe("draftFromNext (로그인 처리에서 서버가 마을을 만들지 정하기, 12.8)", () => {
  it("고른 값을 실은 마을 만들기 주소면 그 값을 돌려줍니다", () => {
    const draft = { kind: "couple", parts: DEFAULT_PARTS, visitor: "v_abc-1", nonce: "n1234567" } satisfies StartDraft;
    expect(draftFromNext(draftFinishPath(draft))).toEqual(draft);
  });

  it("고른 값이 없거나 다른 주소면 null (예전 방식 그대로)", () => {
    expect(draftFromNext(null)).toBeNull();
    expect(draftFromNext("/villages/new")).toBeNull();
    expect(draftFromNext("/village/abc?k=f")).toBeNull();
    expect(draftFromNext("/invite/abcd?k=f&p=a&v=b&n=c")).toBeNull();
    expect(draftFromNext("//evil.example/villages/new?k=f")).toBeNull();
  });
});

describe("초대받은 사람의 옷 주소 (12.8)", () => {
  it("옷 한 줄로 바꿨다가 다시 읽으면 같은 옷", () => {
    expect(parsePartsParam(partsParam(DEFAULT_PARTS))).toEqual(DEFAULT_PARTS);
    // 펫을 고르면 맨 끝에 붙고, 다시 읽어도 그대로 (12.11). 예전 주소(13칸)는 펫 없이 읽힘
    const withDog = { ...DEFAULT_PARTS, pet: "dog" };
    expect(partsParam(withDog)).toBe(`${partsParam(DEFAULT_PARTS)}.dog`);
    expect(parsePartsParam(partsParam(withDog))).toEqual(withDog);
    expect(parsePartsParam(`${partsParam(DEFAULT_PARTS)}.unicorn`)).toEqual(DEFAULT_PARTS);
  });
  it("모양이 틀린 옷 줄은 null", () => {
    expect(parsePartsParam(null)).toBeNull();
    expect(parsePartsParam("a.b")).toBeNull();
    expect(parsePartsParam("a/b.c.d.e.f.g.h.i.j.k.l.m")).toBeNull();
  });
  it("입주 주소에 옷이 실림", () => {
    expect(inviteJoinPath("abc", DEFAULT_PARTS)).toBe(`/invite/abc/join?p=${encodeURIComponent(partsParam(DEFAULT_PARTS))}`);
  });
});
