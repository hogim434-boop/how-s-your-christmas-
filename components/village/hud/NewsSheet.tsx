"use client";

// お知らせ 창입니다. (12.5, 시안 B안) 메뉴 맨 위 배너(NewsBanner)에서 열립니다.
//   - 목록: 탭 4개(すべて・アップデート・イベント・不具合). 맨 위는 최신 소식 큰 카드, 아래는 썸네일 줄
//   - 상세: 창 맨 위를 꽉 채우는 사진 + 그 위에 떠 있는 둥근 ‹(목록으로)·✕ 버튼, 아래에 종류·날짜·제목·본문
//           기능 소개 소식이면 맨 아래에 메뉴 그림으로 "어디서 볼 수 있는지" (NewsMenuGuide)
//   - 배너 하나를 눌러 열었으면 처음부터 그 소식의 상세가 보입니다
//   - 목록 맨 위 「‹ メニュー」: 창을 닫지 않고 메뉴 창으로 돌아갑니다
// 겹쳐 뜨는 창 뼈대는 components/overlay/Overlay.tsx를 씁니다.
//   💡 size="tall": 메뉴 창과 같은 높이로 고정 → 메뉴 ↔ 목록 ↔ 상세를 오가도 창 높이가 출렁이지 않습니다
//   💡 bare: 뼈대의 제목 줄 없이 빈 창만 받아, 상세에서 사진을 창 맨 위까지 채웁니다 (제목 줄은 목록에서 직접 그림)

import { useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Overlay from "@/components/overlay/Overlay";
import { insertJaBreaks } from "@/i18n/jaLineBreak";
import type { Locale } from "@/i18n/messages";
import { filterNews, formatNewsDate, hasUnreadInTab, isNewsNew, type NewsTab } from "@/lib/news/news";
import { NEWS_CATEGORIES, type NewsCategory, type NewsGuide, type NewsItem } from "@/lib/news/updates";
import { UI_COLORS } from "@/lib/village/theme";
import { NewsMenuGuide } from "./NewsMenuGuide";
import { CATEGORY_COLORS, CategoryChip, NewChip, NewsPhoto } from "./newsParts";

/** 탭 순서 */
const TABS: readonly NewsTab[] = ["all", ...NEWS_CATEGORIES];

type NewsSheetLabels = {
  title: string;
  isNew: string;
  backToList: string;
  /** 목록에서 메뉴로 돌아가는 버튼 글자 (「メニュー」) */
  backToMenu: string;
  empty: string;
  /** 닫기 버튼 (화면 읽기용) */
  close: string;
  /** 상세의 메뉴 그림: 「メニュー」 · 말풍선 「ここ！」 · 가리키는 줄 이름 */
  guide: { menu: string; here: string; targets: Record<NewsGuide, string> };
  tabs: Record<NewsTab, string>;
};

interface NewsSheetProps {
  open: boolean;
  /** 처음에 상세로 보여 줄 소식 (없으면 목록) */
  initialId?: string;
  /** 최신이 맨 위로 정렬된 소식 */
  items: NewsItem[];
  /** 메뉴를 열기 직전에 마지막으로 본 소식 id (NEW 표시용) */
  seenId: string | null;
  locale: Locale;
  labels: NewsSheetLabels;
  onClose: () => void;
  /** 메뉴 창으로 돌아가기 */
  onBackToMenu: () => void;
}

export function NewsSheet({ open, onClose, labels, ...rest }: NewsSheetProps) {
  return (
    <Overlay open={open} onClose={onClose} title={labels.title} size="tall" bare>
      {/* 💡 Overlay는 닫히면 안의 내용을 지웁니다 → 다시 열 때마다 탭·화면이 처음 상태로 돌아갑니다 */}
      <NewsSheetBody labels={labels} onClose={onClose} {...rest} />
    </Overlay>
  );
}

/** 창 안에서 "목록"과 "상세" 중 어느 것을 보고 있는지 */
type View = { kind: "list" } | { kind: "detail"; id: string };

function NewsSheetBody({ initialId, items, seenId, locale, labels, onClose, onBackToMenu }: Omit<NewsSheetProps, "open">) {
  const [tab, setTab] = useState<NewsTab>("all");
  const [view, setView] = useState<View>(() =>
    initialId && items.some((item) => item.id === initialId) ? { kind: "detail", id: initialId } : { kind: "list" },
  );

  const detail = view.kind === "detail" ? items.find((item) => item.id === view.id) : undefined;
  if (detail) {
    return (
      <NewsDetail
        // key: 다른 소식으로 바뀌면 스크롤 위치도 맨 위부터
        key={detail.id}
        item={detail}
        isNew={isNewsNew(detail.id, seenId)}
        locale={locale}
        labels={labels}
        onBack={() => setView({ kind: "list" })}
        onClose={onClose}
      />
    );
  }

  const list = filterNews(items, tab);
  const [first, ...rest] = list;
  const categoryLabels: Record<NewsCategory, string> = labels.tabs;
  const fix = (s: string) => (locale === "ja" ? insertJaBreaks(s) : s);
  const open = (id: string) => setView({ kind: "detail", id });

  return (
    <>
      {/* 위: 손잡이 줄 · 제목 「お知らせ」 · 닫기 (뼈대 Overlay의 제목 줄과 같은 모양) */}
      <span aria-hidden="true" className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-[#dfe1ea] sm:hidden" />
      <header className="flex shrink-0 items-center justify-between gap-3 pb-1 pl-5 pr-3 pt-2 sm:pt-4">
        <h2 className="min-w-0 truncate text-[17px] font-bold tracking-tight">{labels.title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={labels.close}
          className="flex size-11 shrink-0 items-center justify-center rounded-full transition active:scale-90"
        >
          <span className="flex size-8 items-center justify-center rounded-full" style={{ backgroundColor: UI_COLORS.surface, color: UI_COLORS.muted }}>
            <X className="size-4" strokeWidth={2.5} aria-hidden="true" />
          </span>
        </button>
      </header>

      {/* 내용: 길면 여기만 스크롤됩니다 */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]">
        {/* 메뉴로 돌아가기 */}
        <button
          type="button"
          onClick={onBackToMenu}
          className="-ml-2 flex min-h-11 shrink-0 items-center gap-0.5 self-start rounded-lg px-2 text-sm font-bold transition active:bg-black/5"
          style={{ color: UI_COLORS.muted }}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {labels.backToMenu}
        </button>

        {/* 탭: 고른 것은 남색 알약. 안 본 소식이 있는 탭에는 작은 빨간 점.
            탭이 많아 좁은 폰에서 넘치면 옆으로 밀어 볼 수 있게 합니다 */}
        <div role="tablist" className="-mx-5 flex shrink-0 gap-1.5 overflow-x-auto border-b border-[#eceef3] px-5 pb-3 [scrollbar-width:none]">
          {TABS.map((t) => {
            const selected = t === tab;
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(t)}
                className="relative min-h-9 shrink-0 rounded-full px-3.5 text-[13px] font-bold transition active:scale-95"
                style={selected ? { backgroundColor: UI_COLORS.navy, color: "#ffffff" } : { backgroundColor: UI_COLORS.surface, color: UI_COLORS.muted }}
              >
                {labels.tabs[t]}
                {t !== "all" && hasUnreadInTab(items, t, seenId) && (
                  <span aria-hidden="true" className="absolute right-1 top-1 size-[7px] rounded-full" style={{ backgroundColor: UI_COLORS.accent }} />
                )}
              </button>
            );
          })}
        </div>

        {!first ? (
          <p className="py-16 text-center text-sm" style={{ color: UI_COLORS.muted }}>
            {labels.empty}
          </p>
        ) : (
          <>
            {/* 맨 위: 가장 최근 소식 큰 카드 */}
            <button
              type="button"
              onClick={() => open(first.id)}
              className="mt-4 flex shrink-0 flex-col overflow-hidden rounded-[18px] text-left transition active:scale-[0.98]"
              style={{ backgroundColor: UI_COLORS.cream }}
            >
              <NewsPhoto image={first.images[0]} locale={locale} alt="" sizes="420px" className="aspect-[2/1] w-full" />
              <span className="flex flex-col gap-1 px-3.5 pb-3.5 pt-3">
                <span className="flex items-center gap-1.5">
                  <CategoryChip category={first.category} label={categoryLabels[first.category]} />
                  {isNewsNew(first.id, seenId) && <NewChip label={labels.isNew} />}
                  <span className="ml-auto text-[11px]" style={{ color: UI_COLORS.muted }}>
                    {formatNewsDate(first.date, locale)}
                  </span>
                </span>
                <span className="text-base font-bold leading-snug">{fix(first.text[locale].title)}</span>
              </span>
            </button>

            {/* 아래: 나머지 소식을 썸네일 줄로 */}
            <ul className="mt-1 flex flex-col">
              {rest.map((item) => (
                <li key={item.id} className="border-b border-[#eceef3] last:border-b-0">
                  <button type="button" onClick={() => open(item.id)} className="flex w-full items-center gap-3 py-3 text-left transition active:bg-black/5">
                    <NewsPhoto image={item.images[0]} locale={locale} alt="" sizes="72px" className="size-[72px] shrink-0 rounded-[14px]" />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-center gap-1.5">
                        <CategoryChip category={item.category} label={categoryLabels[item.category]} />
                        {isNewsNew(item.id, seenId) && <NewChip label={labels.isNew} />}
                        <span className="text-[11px]" style={{ color: UI_COLORS.muted }}>
                          {formatNewsDate(item.date, locale)}
                        </span>
                      </span>
                      <span className="line-clamp-2 text-sm font-bold leading-snug">{fix(item.text[locale].title)}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}

/** 사진 위에 떠 있는 둥근 흰 버튼 (‹ 목록으로 · ✕ 닫기). 누르는 영역 44px */
const FLOAT_BUTTON =
  "absolute top-[22px] z-10 flex size-11 items-center justify-center rounded-full bg-white/95 shadow-[0_4px_14px_rgba(10,14,34,0.25)] transition active:scale-90";

/** 상세: 꽉 찬 사진(여러 장이면 옆으로 넘김) · 종류/날짜 · 제목 · 본문 · 메뉴 그림 */
function NewsDetail({
  item,
  isNew,
  locale,
  labels,
  onBack,
  onClose,
}: {
  item: NewsItem;
  isNew: boolean;
  locale: Locale;
  labels: NewsSheetLabels;
  onBack: () => void;
  onClose: () => void;
}) {
  const text = item.text[locale];
  const fix = (s: string) => (locale === "ja" ? insertJaBreaks(s) : s);
  const many = item.images.length > 1;
  const color = CATEGORY_COLORS[item.category].color;
  // 본문은 \n마다 문단으로 나눕니다 (빈 줄은 버림)
  const paragraphs = (text.body ?? "").split("\n").filter((line) => line.trim() !== "");

  return (
    // 창 전체가 한 덩어리로 스크롤됩니다 (사진도 같이 올라감)
    <article className="min-h-0 flex-1 overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className="relative">
        {/* 사진: 창 폭을 꽉 채움. 여러 장이면 옆으로 넘김 */}
        <div className={many ? "flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]" : ""}>
          {item.images.map((image, i) => (
            <NewsPhoto
              key={i}
              image={image}
              locale={locale}
              alt={many ? `${text.title} (${i + 1}/${item.images.length})` : text.title}
              sizes="448px"
              className={`h-[230px] w-full ${many ? "shrink-0 snap-start" : ""}`}
            />
          ))}
        </div>
        {/* 사진 위 손잡이 줄 (휴대폰에서만) */}
        <span aria-hidden="true" className="absolute left-1/2 top-2.5 h-1 w-9 -translate-x-1/2 rounded-full bg-white/70 sm:hidden" />
        <button type="button" onClick={onBack} aria-label={labels.backToList} className={`${FLOAT_BUTTON} left-3.5`} style={{ color: UI_COLORS.navy }}>
          <ChevronLeft className="size-5" strokeWidth={2.4} aria-hidden="true" />
        </button>
        <button type="button" onClick={onClose} aria-label={labels.close} className={`${FLOAT_BUTTON} right-3.5`} style={{ color: UI_COLORS.navy }}>
          <X className="size-4" strokeWidth={2.6} aria-hidden="true" />
        </button>
      </div>

      {/* 글: 둥근 흰 판이 사진 위로 살짝 올라와 겹칩니다 */}
      <div className="relative -mt-6 flex flex-col gap-3.5 rounded-t-3xl bg-white px-6 pt-[26px]">
        {/* 종류 · 날짜 · NEW 한 줄 */}
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="flex items-center gap-1.5" style={{ color }}>
            <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: color }} />
            {labels.tabs[item.category]}
          </span>
          <span aria-hidden="true" className="text-[#c3c7d4]">
            /
          </span>
          <span className="font-medium" style={{ color: UI_COLORS.muted }}>
            {formatNewsDate(item.date, locale)}
          </span>
          {isNew && (
            <span
              className="ml-auto rounded-full border-[1.5px] px-2 text-[10px] leading-4 tracking-[0.08em]"
              style={{ color: UI_COLORS.accent, borderColor: UI_COLORS.accent }}
            >
              {labels.isNew}
            </span>
          )}
        </div>

        <h3 className="text-[23px] font-bold leading-[1.45] tracking-[0.01em]">{fix(text.title)}</h3>

        {/* 제목 아래 짧은 금색 줄 */}
        <span aria-hidden="true" className="h-[3px] w-8 rounded-full bg-[#f6d27a]" />

        {/* 본문: 문단 사이 4px, 줄 간격 1.65배 (12.10 사용자 요청: 줄 사이가 너무 넓어서 1.85배·10px에서 줄임) */}
        {paragraphs.length > 0 && (
          <div className="flex flex-col gap-1 text-[15px] leading-[1.65]" style={{ color: "#4a5068" }}>
            {/*
              일본어 본문은 말마디 단위로 끊지 않고, 보통 일본어 글처럼 글자 단위로 줄을 바꿔 오른쪽 끝까지 채웁니다
              (12.11 사용자 요청: 줄이 오른쪽 끝까지 안 차서 어색함). 。、가 줄 맨 앞에 오지 않는 규칙(禁則)은 line-break: strict가 지킵니다.
              제목·버튼처럼 짧은 글은 지금처럼 말마디 단위 그대로입니다
            */}
            {paragraphs.map((line, i) => (
              <p
                key={i}
                className={locale === "ja" ? "[line-break:strict] [text-wrap:wrap] [word-break:normal]" : undefined}
              >
                {line}
              </p>
            ))}
          </div>
        )}

        {item.guide && (
          <div className="mt-1.5">
            <NewsMenuGuide
              guide={item.guide}
              labels={{ menu: labels.guide.menu, target: labels.guide.targets[item.guide], here: labels.guide.here }}
            />
          </div>
        )}
      </div>
    </article>
  );
}
