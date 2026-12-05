"use client";

// お知らせ 상세 화면 아래의 "여기서 볼 수 있어요" 메뉴 그림입니다. (12.5, 안내칸 B안)
// 메뉴 창을 작게 그려서, 소식이 소개하는 기능의 줄에 금색 테두리 + 「ここ！」 말풍선을 붙입니다.
//
// 💡 사진이 아니라 화면 코드로 그립니다 → 언어를 바꾸면 그림 속 글자(メニュー·家をアップグレード)도 같이 바뀝니다
// 💡 그림 전체가 하나의 그림(role="img")이라, 화면 읽기 도구는 aria-label("メニュー › 家をアップグレード")만 읽습니다
// 💡 다른 메뉴 줄을 가리키려면 lib/news/updates.ts의 NewsGuide에 이름을 더하고 아래 GUIDE_ROWS에 모양을 더합니다

import { House } from "lucide-react";
import type { NewsGuide } from "@/lib/news/updates";
import { UI_COLORS } from "@/lib/village/theme";

/** 가리킬 메뉴 줄의 모양: 실제 메뉴(MenuSheet.tsx)의 그 줄과 같은 색·아이콘 */
const GUIDE_ROWS: Record<NewsGuide, { icon: typeof House; background: string; iconColor: string; textColor: string }> = {
  // 「家をアップグレード」: 밤하늘 남색 바탕 + 금빛 집 아이콘
  houseUpgrade: { icon: House, background: UI_COLORS.nightSky, iconColor: "#f6d27a", textColor: "#ffffff" },
};

interface NewsMenuGuideProps {
  guide: NewsGuide;
  labels: {
    /** 「メニュー」 */
    menu: string;
    /** 가리키는 줄의 이름 (예: 「家をアップグレード」) */
    target: string;
    /** 말풍선 「ここ！」 */
    here: string;
  };
}

export function NewsMenuGuide({ guide, labels }: NewsMenuGuideProps) {
  const row = GUIDE_ROWS[guide];
  const Icon = row.icon;
  return (
    <div
      role="img"
      aria-label={`${labels.menu} › ${labels.target}`}
      className="h-[180px] overflow-hidden rounded-[20px] px-[18px] pt-[18px]"
      style={{ backgroundColor: UI_COLORS.nightSky }}
    >
      {/* 작은 메뉴 창: 아래쪽은 잘린 것처럼 둥근 위 모서리만 */}
      <div aria-hidden="true" className="flex h-full flex-col gap-[9px] rounded-t-2xl bg-white px-3.5 pt-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold" style={{ color: UI_COLORS.navy }}>
            {labels.menu}
          </span>
          <span className="size-3.5 rounded-full" style={{ backgroundColor: UI_COLORS.surface }} />
        </div>
        {/* 메뉴 맨 위 기능 타일 3개 (ポスト·着せ替え·招待 색) */}
        <div className="grid grid-cols-3 gap-1.5">
          <span className="h-[30px] rounded-[10px] bg-[#c8324a1a]" />
          <span className="h-[30px] rounded-[10px] bg-[#3b6fd41a]" />
          <span className="h-[30px] rounded-[10px] bg-[#c07a121a]" />
        </div>
        {/* 가리키는 줄: 금색 테두리 + 「ここ！」 */}
        <div
          className="relative flex h-[34px] items-center gap-[7px] rounded-[10px] px-2.5 text-[11px] font-bold shadow-[0_0_0_3px_#f6d27a]"
          style={{ backgroundColor: row.background, color: row.textColor }}
        >
          <Icon className="size-3" strokeWidth={2.6} style={{ color: row.iconColor }} />
          <span className="truncate">{labels.target}</span>
          <span
            className="absolute -right-1.5 -top-3.5 rounded-full px-2 py-0.5 text-[10px] font-bold"
            style={{ backgroundColor: "#f6d27a", color: UI_COLORS.nightSky }}
          >
            {labels.here}
          </span>
        </div>
        {/* 그 아래 다른 메뉴 줄 (회색 막대로만) */}
        <span className="h-[30px] rounded-[10px]" style={{ backgroundColor: UI_COLORS.surface }} />
      </div>
    </div>
  );
}
