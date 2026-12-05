"use client";

// 메뉴 맨 위의 업데이트 소식 배너입니다. (12.5, 시안 A안. 사진은 소식의 첫 장)
//   - 「📣 お知らせ」 + 오른쪽 「すべて見る ›」(누르면 お知らせ 창의 목록)
//   - 최근 소식 최대 3개를 사진 배너로 옆으로 넘겨 봅니다. 배너를 누르면 그 소식의 상세가 열립니다
//   - 아래 점: 지금 몇 번째 배너를 보고 있는지
// 소식 글은 lib/news/updates.ts, 계산은 lib/news/news.ts, お知らせ 창은 NewsSheet.tsx.

import { useRef, useState } from "react";
import { ChevronRight, Megaphone } from "lucide-react";
import { insertJaBreaks } from "@/i18n/jaLineBreak";
import type { Locale } from "@/i18n/messages";
import { formatNewsDate, isNewsNew } from "@/lib/news/news";
import type { NewsCategory, NewsItem } from "@/lib/news/updates";
import { UI_COLORS } from "@/lib/village/theme";
import { CategoryChip, NewChip, NewsPhoto } from "./newsParts";

/** 메뉴에 보여 줄 배너 수 (나머지는 「すべて見る」에서) */
const BANNER_COUNT = 3;

interface NewsBannerProps {
  /** 최신이 맨 위로 정렬된 소식 (비어 있으면 아무것도 그리지 않음) */
  items: NewsItem[];
  /** 메뉴를 열기 "직전"에 마지막으로 본 소식 id (NEW 표시용) */
  seenId: string | null;
  locale: Locale;
  labels: { title: string; seeAll: string; isNew: string; categories: Record<NewsCategory, string> };
  /** お知らせ 창 열기. id를 주면 그 소식의 상세로 바로 */
  onOpen: (id?: string) => void;
}

export function NewsBanner({ items, seenId, locale, labels, onOpen }: NewsBannerProps) {
  const banners = items.slice(0, BANNER_COUNT);
  const single = banners.length === 1;
  // 지금 보이는 배너 번호 (아래 점 표시)
  const [active, setActive] = useState(0);
  const stripRef = useRef<HTMLDivElement>(null);
  if (banners.length === 0) return null;

  // 넘길 때마다: 옆으로 간 거리 ÷ 배너 한 칸 폭(배너 + 사이 8px) = 지금 번호
  const handleScroll = () => {
    const strip = stripRef.current;
    const first = strip?.firstElementChild as HTMLElement | null;
    if (!strip || !first) return;
    const index = Math.round(strip.scrollLeft / (first.offsetWidth + 8));
    setActive(Math.min(Math.max(index, 0), banners.length - 1));
  };

  // 일본어는 낱말 중간에서 줄이 바뀌지 않게 (i18n/jaLineBreak.ts)
  const fix = (s: string) => (locale === "ja" ? insertJaBreaks(s) : s);

  return (
    <section aria-label={labels.title} className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[13px] font-bold" style={{ color: UI_COLORS.accent }}>
          <Megaphone className="size-4" strokeWidth={2.4} aria-hidden="true" />
          {labels.title}
        </span>
        {/* 누르는 영역을 넉넉히(44px) 잡고, 글자는 작게 */}
        <button
          type="button"
          onClick={() => onOpen()}
          className="-mr-2 flex min-h-11 items-center gap-0.5 rounded-lg px-2 text-xs font-bold transition active:bg-black/5"
          style={{ color: UI_COLORS.muted }}
        >
          {labels.seeAll}
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* 배너 줄: 여러 개면 옆으로 넘김. snap: 멈추면 배너 하나에 딱 맞춤, 다음 배너가 살짝 보이게 폭 85% */}
      <div
        ref={stripRef}
        onScroll={single ? undefined : handleScroll}
        className={single ? "" : "-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-2 overflow-x-auto px-5 [scrollbar-width:none]"}
      >
        {banners.map((item) => {
          const text = item.text[locale];
          const isNew = isNewsNew(item.id, seenId);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpen(item.id)}
              className={`flex flex-col text-left transition active:scale-[0.98] ${single ? "w-full" : "w-[85%] shrink-0 snap-start"}`}
            >
              {/* 사진 한 장 위에 글을 얹은 카드: 아래쪽을 어둡게 물들여 흰 글자가 잘 읽히게 합니다 */}
              <div className="relative w-full overflow-hidden rounded-[18px] shadow-[0_6px_18px_rgba(10,14,34,0.18)]">
                <NewsPhoto image={item.images[0]} locale={locale} alt="" sizes="360px" className="aspect-[16/9] w-full" />
                {/* 아래 60%를 남색으로 서서히 물들이는 층 (사진 → 글자 사이 다리 역할) */}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[65%]"
                  style={{ background: "linear-gradient(to top, rgba(14,18,40,0.88) 0%, rgba(14,18,40,0.55) 45%, rgba(14,18,40,0) 100%)" }}
                />
                {/* 사진 위 왼쪽 위: NEW, 오른쪽 위: 종류 */}
                <span className="absolute left-2.5 top-2.5 flex gap-1.5">{isNew && <NewChip label={labels.isNew} />}</span>
                <span className="absolute right-2.5 top-2.5">
                  <CategoryChip category={item.category} label={labels.categories[item.category]} />
                </span>
                {/* 아래: 날짜 · 제목(흰 글자) + 오른쪽 둥근 화살표 */}
                <span className="absolute inset-x-0 bottom-0 flex items-end gap-3 px-3.5 pb-3">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5 [text-shadow:0_1px_4px_rgba(0,0,0,0.35)]">
                    <span className="text-[11px] font-medium text-white/80">{formatNewsDate(item.date, locale)}</span>
                    <span className="line-clamp-2 text-[15px] font-bold leading-snug text-white">{fix(text.title)}</span>
                  </span>
                  <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/25 backdrop-blur-sm">
                    <ChevronRight className="size-4 text-white" strokeWidth={2.6} />
                  </span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 점 표시: 배너가 2개 이상일 때만. 지금 보는 것은 길쭉한 남색 */}
      {!single && (
        <div className="flex justify-center gap-1.5" aria-hidden="true">
          {banners.map((item, i) => (
            <span
              key={item.id}
              className="h-1.5 rounded-full transition-all"
              style={{ width: i === active ? 18 : 6, backgroundColor: i === active ? UI_COLORS.navy : "#d3d6e0" }}
            />
          ))}
        </div>
      )}
    </section>
  );
}
