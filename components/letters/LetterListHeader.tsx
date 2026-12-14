// 편지함 "받은 편지" 탭의 칸 제목 줄과 빈 칸 표시입니다. (12.5 사용자 요청: 마을 안 편지와 마을 밖 편지 칸을 확실하게 나누기)
//  - 제목 앞 작은 점 색 = 내 집 카드 막대 색과 같음 (남색 = 마을 편지, 분홍 = 마을 밖 편지)
//  - 편지가 0통이면 제목 아래에 옅은 점선 칸 「まだありません」을 둡니다 (칸이 비어 있다는 게 보이게)
// 쓰는 곳: letters/LetterboxPanel.tsx (마을 편지), guest/GuestLettersSection.tsx (마을 밖 편지)

import { useContext, type CSSProperties } from "react";
import { LocaleContext } from "@/i18n/LocaleContext";
import type { Locale } from "@/i18n/messages";
import { UI_COLORS } from "@/lib/village/theme";

/** 빈 칸 글 */
const EMPTY_TEXT: Record<Locale, string> = { ja: "まだありません", ko: "아직 없어요", en: "None yet", zh: "还没有", "zh-TW": "還沒有" };

interface LetterListHeaderProps {
  title: string;
  /** 오른쪽 통수 글 (예: 2通) */
  countLabel: string;
  /** 제목 앞 점 색 (배경 값: 색 또는 그라데이션) */
  dot: CSSProperties["background"];
}

export function LetterListHeader({ title, countLabel, dot }: LetterListHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 px-1">
      <h3 className="flex min-w-0 items-center gap-2 text-sm font-bold">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: dot }} />
        <span className="truncate">{title}</span>
      </h3>
      <span className="shrink-0 text-xs font-semibold tabular-nums" style={{ color: UI_COLORS.muted }}>
        {countLabel}
      </span>
    </div>
  );
}

/** 편지가 0통인 칸: 옅은 점선 네모 (목록 <ul> 안에 넣는 <li>) */
export function LetterListEmpty() {
  const locale = useContext(LocaleContext);
  return (
    <li className="rounded-2xl border border-dashed border-[#d5d8e3] py-4 text-center text-xs" style={{ color: UI_COLORS.muted }}>
      {EMPTY_TEXT[locale]}
    </li>
  );
}
