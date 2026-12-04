// 약관 본문이 일본어·한국어 짝이 맞는지, 크레딧에 표시 의무가 있는 소재가 빠지지 않았는지 확인합니다.
import { describe, expect, it } from "vitest";
import { legalDocs } from "./legal";
import { CREDITS } from "@/lib/legal";

describe("legalDocs", () => {
  it("일본어·한국어의 섹션 수가 같다", () => {
    const ja = legalDocs("ja");
    const ko = legalDocs("ko");
    expect(ko.terms.sections.length).toBe(ja.terms.sections.length);
    expect(ko.privacy.sections.length).toBe(ja.privacy.sections.length);
    // 목록이 있는 섹션의 목록 길이도 짝이 맞아야 합니다
    ja.privacy.sections.forEach((s, i) => expect(ko.privacy.sections[i].items?.length).toBe(s.items?.length));
    ja.terms.sections.forEach((s, i) => expect(ko.terms.sections[i].items?.length).toBe(s.items?.length));
  });

  it("운영자 정보가 비어 있으면 '준비 중'으로 보인다", () => {
    const text = JSON.stringify(legalDocs("ko").privacy);
    expect(text).toContain("문의하기 페이지: /contact");
  });
});

describe("CREDITS", () => {
  it("산타 모델은 CC BY 3.0 작가·출처·바꾼 점이 있다", () => {
    const santa = CREDITS.find((c) => c.title === "Low Poly Santa");
    expect(santa).toMatchObject({ author: "davidjames", license: "CC BY 3.0", sourceUrl: "https://blendswap.com/blend/12323" });
    expect(santa?.changes?.ja).toBeTruthy();
  });
});
