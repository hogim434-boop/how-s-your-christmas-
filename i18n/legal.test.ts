// 약관 본문이 일본어·한국어·영어 짝이 맞는지, 크레딧에 표시 의무가 있는 소재가 빠지지 않았는지 확인합니다.
import { describe, expect, it } from "vitest";
import { legalDate, legalDocs, legalPageTitle, legalUi } from "./legal";
import { CREDITS } from "@/lib/legal";

describe("legalDocs", () => {
  it("일본어·한국어·영어의 섹션 수가 같다", () => {
    const ja = legalDocs("ja");
    for (const other of [legalDocs("ko"), legalDocs("en")]) {
      expect(other.terms.sections.length).toBe(ja.terms.sections.length);
      expect(other.privacy.sections.length).toBe(ja.privacy.sections.length);
      // 목록이 있는 섹션의 목록 길이도 짝이 맞아야 합니다
      ja.privacy.sections.forEach((s, i) => expect(other.privacy.sections[i].items?.length).toBe(s.items?.length));
      ja.terms.sections.forEach((s, i) => expect(other.terms.sections[i].items?.length).toBe(s.items?.length));
    }
  });

  it("영어판: 문의처는 개발자 이름만 적고(공동 대표 줄 없음), 줄바꿈 표시가 섞이지 않는다", () => {
    const en = JSON.stringify(legalDocs("en"));
    expect(en).toContain("Operator: How's your Christmas (Developer: jin)");
    expect(en).toContain("Privacy contact: jin");
    expect(en).not.toContain("\u200B");
    expect(legalUi("en").terms).toBe("Terms of Service");
    expect(legalPageTitle("en", "privacy")).toBe("Privacy Policy | How's your Christmas");
  });

  it("문의처에 상호·언어별 대표·메일이 들어가고, 개인정보에는 보호책임자 줄이 있다", () => {
    const ko = JSON.stringify(legalDocs("ko").privacy);
    expect(ko).toContain("운영: How's your Christmas (공동 대표: 김호, 이원효 / 개발자: 김호)");
    expect(ko).toContain("개인정보 보호책임자: 김호");
    expect(ko).toContain("howsyourchristmas@gmail.com");
    expect(JSON.stringify(legalDocs("ja").terms).replaceAll("\u200B", "")).toContain("運営：How's your Christmas（共同代表：邦光仁、イ・ウォンヒョ／開発：邦光仁）");
  });
});

describe("CREDITS", () => {
  it("지붕 위 산타 모델은 엘프로 바뀌어 크레딧에 없다 (12.4)", () => {
    expect(CREDITS.find((c) => c.title === "Low Poly Santa")).toBeUndefined();
  });
  it("소재마다 작가·출처·라이선스 주소가 있다", () => {
    for (const c of CREDITS) {
      expect(c.author && c.sourceUrl.startsWith("https://") && c.licenseUrl.startsWith("https://")).toBeTruthy();
      expect(c.usedFor.ja && c.usedFor.ko && c.usedFor.en).toBeTruthy();
    }
  });
});

describe("legalDate", () => {
  it("언어에 맞는 날짜 글자", () => {
    expect(legalDate("2026-12-04", "ko")).toBe("2026년 12월 4일");
    expect(legalDate("2026-12-04", "ja")).toBe("2026年12月4日");
    expect(legalDate("2026-12-04", "en")).toBe("December 4, 2026");
  });

  it("중국어 화면: 약관 본문은 영어판, 버튼·날짜는 중국어", () => {
    expect(legalDocs("zh")).toEqual(legalDocs("en"));
    expect(legalUi("zh").terms).toBe("服务条款");
    expect(legalDate("2026-12-04", "zh")).toBe("2026年12月4日");
    expect(legalDocs("zh-TW")).toEqual(legalDocs("en"));
    expect(legalUi("zh-TW").terms).toBe("服務條款");
  });
});
