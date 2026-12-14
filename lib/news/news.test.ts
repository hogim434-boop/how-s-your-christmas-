// 업데이트 소식 계산 테스트: 새 소식인지, 빨간 점을 띄울지, 날짜 표시 (12.5)
import { describe, expect, it } from "vitest";
import { filterNews, firstVisitSeenId, formatNewsDate, hasUnreadInTab, hasUnreadNews, isNewsNew, latestNewsId, newsImageSrc, sortNews } from "./news";
import type { NewsCategory, NewsItem } from "./updates";

const item = (id: string, category: NewsCategory = "update"): NewsItem => ({
  id,
  date: id.slice(0, 10),
  category,
  text: { ja: { title: id }, ko: { title: id }, en: { title: id }, zh: { title: id }, "zh-TW": { title: id } },
  images: [{ src: "/news/test.jpg", width: 16, height: 9 }],
});

describe("latestNewsId", () => {
  it("소식이 없으면 null", () => {
    expect(latestNewsId([])).toBeNull();
  });
  it("적은 순서와 상관없이 가장 늦은 id", () => {
    expect(latestNewsId([item("2026-12-04"), item("2026-12-06"), item("2026-12-05")])).toBe("2026-12-06");
  });
  it("같은 날 두 번째 소식이 더 늦음", () => {
    expect(latestNewsId([item("2026-12-05"), item("2026-12-05-2")])).toBe("2026-12-05-2");
  });
});

describe("isNewsNew", () => {
  it("기억이 없으면(처음 온 사람) 새 소식이 아님", () => {
    expect(isNewsNew("2026-12-05", null)).toBe(false);
  });
  it("본 것보다 뒤면 새 소식", () => {
    expect(isNewsNew("2026-12-06", "2026-12-05")).toBe(true);
    expect(isNewsNew("2026-12-05-2", "2026-12-05")).toBe(true);
  });
  it("본 것과 같거나 앞이면 새 소식이 아님", () => {
    expect(isNewsNew("2026-12-05", "2026-12-05")).toBe(false);
    expect(isNewsNew("2026-12-04", "2026-12-05")).toBe(false);
  });
});

describe("hasUnreadNews", () => {
  const list = [item("2026-12-04"), item("2026-12-06")];
  it("안 본 소식이 있으면 빨간 점", () => {
    expect(hasUnreadNews(list, "2026-12-04")).toBe(true);
  });
  it("다 봤으면 빨간 점 없음", () => {
    expect(hasUnreadNews(list, "2026-12-06")).toBe(false);
  });
  it("처음 온 사람이나 소식이 없을 때는 빨간 점 없음", () => {
    expect(hasUnreadNews(list, null)).toBe(false);
    expect(hasUnreadNews([], "2026-12-04")).toBe(false);
  });
});

describe("sortNews", () => {
  it("최신이 맨 위", () => {
    const sorted = sortNews([item("2026-12-04"), item("2026-12-06"), item("2026-12-05-2"), item("2026-12-05")]);
    expect(sorted.map((n) => n.id)).toEqual(["2026-12-06", "2026-12-05-2", "2026-12-05", "2026-12-04"]);
  });
});

describe("formatNewsDate", () => {
  it("언어마다 짧은 날짜", () => {
    expect(formatNewsDate("2026-12-05", "ja")).toBe("12月5日");
    expect(formatNewsDate("2026-12-05", "ko")).toBe("12월 5일");
    expect(formatNewsDate("2026-12-05", "en")).toBe("Dec 5");
  });
  it("모양이 틀리면 그대로", () => {
    expect(formatNewsDate("12/5", "ja")).toBe("12/5");
  });
});

describe("newsImageSrc", () => {
  it("사진이 하나면 모든 언어에 같은 사진", () => {
    expect(newsImageSrc({ src: "/news/a.jpg", width: 10, height: 10 }, "ko")).toBe("/news/a.jpg");
  });
  it("언어별 사진이 있으면 그 언어, 없으면 일본어", () => {
    const image = { src: { ja: "/news/a-ja.jpg", ko: "/news/a-ko.jpg" }, width: 10, height: 10 };
    expect(newsImageSrc(image, "ko")).toBe("/news/a-ko.jpg");
    expect(newsImageSrc(image, "en")).toBe("/news/a-ja.jpg");
  });
});

describe("filterNews · hasUnreadInTab", () => {
  const list = [item("2026-12-06", "event"), item("2026-12-05", "update"), item("2026-12-04", "fix")];
  it("전체 탭은 모두, 종류 탭은 그 종류만", () => {
    expect(filterNews(list, "all").map((n) => n.id)).toEqual(["2026-12-06", "2026-12-05", "2026-12-04"]);
    expect(filterNews(list, "fix").map((n) => n.id)).toEqual(["2026-12-04"]);
  });
  it("안 본 소식이 있는 탭에만 빨간 점", () => {
    expect(hasUnreadInTab(list, "event", "2026-12-05")).toBe(true);
    expect(hasUnreadInTab(list, "update", "2026-12-05")).toBe(false);
    expect(hasUnreadInTab(list, "all", "2026-12-05")).toBe(true);
  });
});

describe("firstVisitSeenId (처음 온 기기)", () => {
  it("소식이 하나뿐이면 빈 값 → 그 소식이 새 소식", () => {
    const list = [item("2026-12-05")];
    const seen = firstVisitSeenId(list);
    expect(seen).toBe("");
    expect(hasUnreadNews(list, seen)).toBe(true);
  });
  it("여러 개면 가장 최근 것 하나만 새 소식", () => {
    const list = sortNews([item("2026-12-05"), item("2026-12-07"), item("2026-12-06")]);
    const seen = firstVisitSeenId(list);
    expect(list.filter((n) => isNewsNew(n.id, seen)).map((n) => n.id)).toEqual(["2026-12-07"]);
  });
  it("소식이 없으면 null", () => {
    expect(firstVisitSeenId([])).toBeNull();
  });
});
