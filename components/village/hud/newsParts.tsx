"use client";

// 업데이트 소식 화면(메뉴 배너 NewsBanner · お知らせ 창 NewsSheet)이 함께 쓰는 작은 조각들입니다. (12.5)
//   - CategoryChip: 종류 색 라벨 (アップデート 파랑 · イベント 주황 · 不具合 회색)
//   - NewChip: 빨간 「NEW」
//   - NewsPhoto: 소식 사진 한 장 (12.5: 소식마다 사진이 꼭 있게 바뀌어, 사진 없을 때의 남색 판은 뺐습니다)

import type { CSSProperties } from "react";
import Image from "next/image";
import type { Locale } from "@/i18n/messages";
import { newsImageSrc } from "@/lib/news/news";
import type { NewsCategory, NewsImage } from "@/lib/news/updates";
import { UI_COLORS } from "@/lib/village/theme";

/** 종류마다 글자색·바탕색 (글자 대비 4.5:1 이상인 짝) */
export const CATEGORY_COLORS: Record<NewsCategory, { color: string; bg: string }> = {
  update: { color: "#2a55b0", bg: "#e3ebfb" },
  event: { color: "#b0420e", bg: "#fde9dc" },
  fix: { color: "#4a5068", bg: "#eceef3" },
};

export function CategoryChip({ category, label }: { category: NewsCategory; label: string }) {
  const { color, bg } = CATEGORY_COLORS[category];
  return (
    <span className="shrink-0 rounded-full px-2 py-px text-[11px] font-bold leading-[18px]" style={{ color, backgroundColor: bg }}>
      {label}
    </span>
  );
}

export function NewChip({ label }: { label: string }) {
  return (
    <span className="shrink-0 rounded-full px-2 py-px text-[11px] font-bold leading-[18px] text-white" style={{ backgroundColor: UI_COLORS.accent }}>
      {label}
    </span>
  );
}

/**
 * 소식 사진 한 장을 주어진 틀(className: 크기·모서리) 안에 꽉 채워 보여 줍니다.
 * 💡 next/image: 폰 화면 크기에 맞게 줄이고 가벼운 형식으로 바꿔 보내 줍니다
 */
export function NewsPhoto({
  image,
  locale,
  alt,
  sizes,
  className,
  style,
}: {
  image: NewsImage;
  locale: Locale;
  alt: string;
  /** 화면에서 보이는 대략의 폭 (알맞은 크기의 사진을 고르는 데 씀) */
  sizes: string;
  className: string;
  /** 틀의 비율 등 추가 모양 (예: 원본 사진 비율 그대로) */
  style?: CSSProperties;
}) {
  return (
    <div className={`relative overflow-hidden bg-black/5 ${className}`} style={style}>
      <Image src={newsImageSrc(image, locale)} alt={alt} fill sizes={sizes} draggable={false} className="object-cover" />
    </div>
  );
}
