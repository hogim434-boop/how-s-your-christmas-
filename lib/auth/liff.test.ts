// LIFF 로그인 도우미(liff.ts) 테스트입니다.
import { describe, expect, it } from "vitest";
import { LIFF_ID, liffLoginUrl, liffStatePath } from "./liff";


describe("liffLoginUrl", () => {
  it("LIFF 주소 뒤에 로그인 경로와 값을 붙입니다", () => {
    expect(liffLoginUrl("?invite=abc")).toBe(`https://liff.line.me/${LIFF_ID}/auth/line/liff?invite=abc`);
    expect(liffLoginUrl("")).toBe(`https://liff.line.me/${LIFF_ID}/auth/line/liff`);
  });
});

describe("liffStatePath", () => {
  it("우리 로그인 경로만 꺼냅니다", () => {
    expect(liffStatePath("/auth/line/liff")).toBe("/auth/line/liff");
    expect(liffStatePath("/auth/line/liff?invite=abc&next=%2Fvillage%2Fx")).toBe("/auth/line/liff?invite=abc&next=%2Fvillage%2Fx");
    expect(liffStatePath("/auth/line/liff/?invite=abc")).toBe("/auth/line/liff?invite=abc");
  });

  it("로그인 전 만들기의 평평한 값(k·p·v·n)은 통과합니다 (12.7)", () => {
    const flat = "/auth/line/liff?k=c&p=girl.wavy.brown.cardigan.pink.skirt.navy.none.red.none.red.loafer.black&v=3f1c2b9e-1234-4abc-9def-0123456789ab&n=abcd1234";
    expect(liffStatePath(flat)).toBe(flat);
    // 겹친 주소를 LINE이 풀어 버린 모양(?가 두 번)은 거절됩니다. 그래서 평평하게 보냅니다
    expect(liffStatePath("/auth/line/liff?next=/villages/new?k=c&p=a")).toBeNull();
  });

  it("다른 경로·다른 사이트·이상한 글자는 거절합니다", () => {
    expect(liffStatePath(undefined)).toBeNull();
    expect(liffStatePath("")).toBeNull();
    expect(liffStatePath("/village/abc")).toBeNull();
    expect(liffStatePath("//evil.com/auth/line/liff")).toBeNull();
    expect(liffStatePath("https://evil.com/auth/line/liff")).toBeNull();
    expect(liffStatePath("/auth/line/liffx")).toBeNull();
    expect(liffStatePath("/auth/line/liff?a=<script>")).toBeNull();
    expect(liffStatePath("/auth/line/liff?a=1#frag")).toBeNull();
  });
});
