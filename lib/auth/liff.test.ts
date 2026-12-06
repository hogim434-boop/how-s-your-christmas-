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
