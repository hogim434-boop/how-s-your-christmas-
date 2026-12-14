// 문구 사전 검사: 숫자 문구 도우미(countText)와, 세 언어의 자리표시자({name} 등)가 서로 맞는지 확인합니다.
import { describe, expect, it } from "vitest";
import { CHINESE_CHOICES, LANGUAGE_TABS, languageTab } from "./languageChoices";
import { countText, getMessages, getPlainMessages, htmlLang, localeFromLanguageTag, LOCALES, parseLocale } from "./messages";

describe("countText (숫자 문구)", () => {
  it("영어는 1개일 때와 여러 개일 때 다른 말을 고른다", () => {
    expect(countText("{n} day|{n} days", 1)).toBe("1 day");
    expect(countText("{n} day|{n} days", 24)).toBe("24 days");
    expect(countText("{n} day|{n} days", 0)).toBe("0 days");
  });

  it("| 가 없는 일본어·한국어 문구는 숫자만 바꾼다", () => {
    expect(countText("D-{n}", 1)).toBe("D-1");
    expect(countText("{n}통", 3)).toBe("3통");
  });
});

describe("언어 목록", () => {
  it("영어 주소(?lang=en)도 알아듣고, 모르는 언어는 null", () => {
    expect(parseLocale("en")).toBe("en");
    expect(parseLocale("fr")).toBeNull();
  });

  it("중국어 주소(?lang=zh)도 알아듣고, html lang은 간체(zh-Hans)로 적는다", () => {
    expect(parseLocale("zh")).toBe("zh");
    expect(htmlLang("zh")).toBe("zh-Hans");
    expect(htmlLang("ja")).toBe("ja");
  });

  it("번체 주소(?lang=zh-TW)도 알아듣고, html lang은 번체(zh-Hant-TW)로 적는다", () => {
    expect(parseLocale("zh-TW")).toBe("zh-TW");
    expect(htmlLang("zh-TW")).toBe("zh-Hant-TW");
  });

  it("휴대폰 언어: 대만·홍콩·마카오는 번체, 그 밖의 중국어는 간체", () => {
    for (const tag of ["zh-TW", "zh-Hant-TW", "zh-HK", "zh-MO", "zh-Hant"]) expect(localeFromLanguageTag(tag), tag).toBe("zh-TW");
    for (const tag of ["zh", "zh-CN", "zh-Hans-CN", "zh-SG", "zh-Hans-HK"]) expect(localeFromLanguageTag(tag), tag).toBe("zh");
    expect(localeFromLanguageTag("ko-KR")).toBe("ko");
    expect(localeFromLanguageTag("en-TW")).toBe("en");
    expect(localeFromLanguageTag("fr-FR")).toBeNull();
  });
});

describe("언어 고르기 칸", () => {
  it("칸은 항상 네 개이고, 번체·간체는 「中文」 안에서 고른다", () => {
    expect(LANGUAGE_TABS.map((c) => c.label)).toEqual(["日本語", "한국어", "English", "中文"]);
    expect(CHINESE_CHOICES.map((c) => c.label)).toEqual(["繁體中文", "简体中文"]);
  });

  it("모든 언어를 칸이나 「中文」 안에서 고를 수 있다", () => {
    const reachable = [...LANGUAGE_TABS.map((c) => c.value).filter((v) => v !== "chinese"), ...CHINESE_CHOICES.map((c) => c.value)];
    expect([...reachable].sort()).toEqual([...LOCALES].sort());
  });

  it("번체·간체 화면은 「中文」 칸이 골라진 모양이다", () => {
    expect(languageTab("zh-TW")).toBe("chinese");
    expect(languageTab("zh")).toBe("chinese");
    expect(languageTab("ko")).toBe("ko");
  });
});

/** 문구 묶음을 "키 → 글자" 한 줄 목록으로 펼칩니다 (배열·안쪽 묶음까지) */
function flatten(value: unknown, path = ""): Record<string, string> {
  if (typeof value === "string") return { [path]: value };
  const out: Record<string, string> = {};
  for (const [key, child] of Object.entries(value as object)) Object.assign(out, flatten(child, path ? `${path}.${key}` : key));
  return out;
}

/** 글자 안의 자리표시자 이름들. 예: "{name}님의 집 Lv.{lv}" → "lv,name" */
const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort().join(",");

describe("세 언어 문구 맞추기", () => {
  const ja = flatten(getPlainMessages("ja"));

  for (const locale of LOCALES) {
    it(`${locale}: 키가 일본어와 같고, 비어 있는 문구가 없다`, () => {
      const other = flatten(getPlainMessages(locale));
      expect(Object.keys(other).sort()).toEqual(Object.keys(ja).sort());
      for (const [key, text] of Object.entries(other)) expect(text.trim(), key).not.toBe("");
    });

    it(`${locale}: {name} 같은 자리표시자가 일본어와 같다`, () => {
      const other = flatten(getPlainMessages(locale));
      for (const key of Object.keys(ja)) expect(placeholders(other[key]), key).toBe(placeholders(ja[key]));
    });
  }

  it("중국어 문구에는 영어식 단수·복수 표시(|)나 일본어 가나가 섞이지 않는다", () => {
    for (const locale of ["zh", "zh-TW"] as const) {
      for (const [key, text] of Object.entries(flatten(getPlainMessages(locale)))) {
        expect(text, key).not.toContain("|");
        expect(text, key).not.toMatch(/[\u3040-\u30ff]/);
      }
    }
  });

  it("번체 문구에 자주 쓰는 간체자가 섞이지 않는다", () => {
    for (const [key, text] of Object.entries(flatten(getPlainMessages("zh-TW")))) {
      expect(text, key).not.toMatch(/[这们圣诞树镇饰请链复单动态账录图开关门时还对个为来发点击]/);
    }
  });

  it("영어 문구에는 일본어용 보이지 않는 줄바꿈 표시가 섞이지 않는다", () => {
    expect(JSON.stringify(getMessages("en"))).not.toContain("​");
  });
});
