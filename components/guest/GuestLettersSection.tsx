"use client";

// 편지함 "받은 편지" 탭 맨 위의 "내 집" 카드입니다. (안 B, 12.3 / 12.4 고침 / 12.5 새 디자인)
//  - 위: 내 집 그림 + 지금 단계 이름 + 받은 편지 수 + 얇은 두 색 막대 (남색 = 마을 편지, 분홍 = 마을 밖 편지)
//    집 단계는 마을 사람 편지 + 마을 밖 편지를 합친 개수로 정해집니다 (12.4 미팅 규칙)
//  - 12.25 전에는 「家をレベルアップ」 버튼으로 공유 창(StoryShareSheet)을 엽니다 (메뉴 버튼과 같은 밤하늘 남색)
//  - 아래: 마을 밖에서 온 편지 목록 (0통이어도 제목 줄 「村の外から届いた手紙 0通」은 보임). 12.25 전에는 보낸 사람 이름만 (내용은 잠김)
//  - 12.25부터: 줄을 누르면 편지 읽기 창이 열립니다 (마을 안 편지와 같은 읽기 화면)
// 🎨 12.5 사용자 요청: 세련되게, 꼭 필요한 내용만 (합친 수 설명·남은 통수 글·빈 목록 안내 글은 뺌. 단계별 자세한 내용은 업그레이드 창에서)
// 💡 잠금 전에는 데이터베이스가 내용을 아예 보내지 않습니다 (my_guest_letters, 마이그레이션 21).
//    그래서 화면에서 숨기는 것이 아니라, 브라우저에 내용이 도착하지 않습니다.
// 숨기기·신고 버튼은 만들지 않습니다 (12.3 사용자 결정).

import { useContext, useEffect, useState } from "react";
import { ChevronRight, House, Lock, Mail, MailOpen } from "lucide-react";
import { LocaleContext, useMessages } from "@/i18n/LocaleContext";
import type { Locale } from "@/i18n/messages";
import { countText } from "@/i18n/messages";
import { fetchMyGuestLetters, type GuestLetter } from "@/lib/guest/store";
import { GUEST_LEVEL_THRESHOLDS, guestLevel } from "@/lib/guest/levels";
import { UI_COLORS } from "@/lib/village/theme";
import { PAPER_LOOK } from "@/components/letters/paperLook";
import { LetterListEmpty, LetterListHeader } from "@/components/letters/LetterListHeader";
import { HouseLevelPicture } from "./HouseLevelPicture";
import { OUTSIDE_BAR, barSpot } from "./StoryShareSheet";

interface GuestLettersSectionProps {
  villageId: string;
  /** 연습용 마을이면 데이터베이스를 부르지 않습니다 */
  isDemo: boolean;
  /** 잠금이 풀린 편지를 눌렀을 때 */
  onRead: (letter: GuestLetter) => void;
  /** 집 단계를 정하는 받은 편지 수 (마을 사람 편지 + 마을 밖 편지, 이름표 칩과 같은 값) */
  houseCount: number;
  /** 주면 「家をレベルアップ」 버튼을 보여 줍니다 (12.25 전에만) */
  onOpenStoryShare?: () => void;
}

/** 마을 밖 편지 칸 제목 (이 카드에만 쓰는 문구) */
const OUTSIDE_TITLE: Record<Locale, string> = {
  ja: "村の外から届いた手紙",
  ko: "마을 밖에서 온 편지",
  en: "Letters from outside the village",
  zh: "来自小镇以外的信",
  "zh-TW": "來自小鎮以外的信",
};

/** "Lv.0 ・ ふつうの家" 사이 점 (일본어는 가운뎃점 ・) */
const LEVEL_SEPARATOR: Record<Locale, string> = { ja: " ・ ", ko: " · ", en: " · ", zh: " · ", "zh-TW": " · " };

/** 편지 한 줄 모양: 마을 안 편지 줄(LetterboxPanel)과 같은 흰 카드 + 옅은 테두리 / 앞의 둥근 네모 아이콘 칸 */
const ROW = "rounded-2xl border border-[#e6e8f0] bg-white";
const ICON_BOX = "flex size-10 shrink-0 items-center justify-center rounded-xl";

/** 막대 끝 = 마지막 단계 통수 (10통) */
const LAST_THRESHOLD = GUEST_LEVEL_THRESHOLDS[GUEST_LEVEL_THRESHOLDS.length - 1];

/** 이 브라우저에서 이미 열어 본 밖 편지 번호들 (처음 열 때만 봉투 연출을 보여 주려고) */
const OPENED_KEY = "hyc-guest-opened";

export function readOpenedGuestLetters(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(OPENED_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

export function markGuestLetterOpened(id: string) {
  const opened = readOpenedGuestLetters();
  opened.add(id);
  localStorage.setItem(OPENED_KEY, JSON.stringify([...opened]));
}

export function GuestLettersSection({ villageId, isDemo, onRead, houseCount, onOpenStoryShare }: GuestLettersSectionProps) {
  const t = useMessages();
  const locale = useContext(LocaleContext);
  // null = 아직 불러오는 중 (연습용 마을은 처음부터 빈 목록)
  const [letters, setLetters] = useState<GuestLetter[] | null>(isDemo ? [] : null);
  const [opened, setOpened] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    void fetchMyGuestLetters(villageId).then((list) => {
      if (cancelled) return;
      setLetters(list ?? []);
      setOpened(readOpenedGuestLetters());
    });
    return () => {
      cancelled = true;
    };
  }, [villageId, isDemo]);

  if (letters === null) return null;

  // 집 단계는 합친 개수로, 목록은 마을 밖 편지만
  const count = letters.length;
  const total = Math.max(0, Math.floor(houseCount));
  const level = guestLevel(total);
  // 막대 안 남색(마을 편지) 길이: 합계에서 마을 밖 편지를 뺀 만큼
  const villagePart = total - Math.min(count, total);

  return (
    <section className="flex flex-col gap-3">
      {/* ① 내 집 카드 */}
      <div className="flex flex-col gap-3 rounded-[20px] p-3.5" style={{ backgroundColor: UI_COLORS.surface }}>
        <div className="flex items-center gap-3">
          <div className="size-12 shrink-0 overflow-hidden rounded-xl bg-white">
            <HouseLevelPicture level={level} className="size-full" />
          </div>
          <p className="min-w-0 flex-1 text-[15px] font-bold leading-snug">
            Lv.{level}
            {LEVEL_SEPARATOR[locale]}
            {t.guestLevelNames[level]}
          </p>
          <p className="shrink-0 text-xl font-bold tabular-nums">
            {total}
            <span className="text-xs font-medium" style={{ color: UI_COLORS.muted }}>
              /{LAST_THRESHOLD}
            </span>
          </p>
        </div>
        {/* 얇은 두 색 막대: 분홍(합계까지) 위에 남색(마을 편지까지)을 겹쳐 칠함 */}
        <div aria-hidden="true" className="relative h-1.5 overflow-hidden rounded-full bg-[#dfe2ec]">
          <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${barSpot(total)}%`, background: OUTSIDE_BAR }} />
          <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${barSpot(villagePart)}%`, backgroundColor: UI_COLORS.navy }} />
        </div>
        {onOpenStoryShare && (
          <button
            type="button"
            onClick={onOpenStoryShare}
            className="flex h-12 w-full items-center gap-2.5 rounded-xl px-4 text-left text-white transition active:brightness-95"
            // 메뉴의 「家をレベルアップ」 버튼과 같은 밤하늘 남색 + 금빛 집 아이콘 (12.5)
            style={{ background: `linear-gradient(90deg, ${UI_COLORS.nightSky}, #3b4680)` }}
          >
            <House className="size-[18px] shrink-0" style={{ color: "#f6d27a" }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-sm font-bold">{t.storyShare}</span>
            <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* ② 마을 밖 편지 칸: 제목 줄 + 목록 (0통이면 점선 빈 칸). 마을 안 편지 칸과 같은 줄 모양 (12.5 사용자 요청: 두 칸을 확실히 나누기) */}
      <div className="mt-2 flex flex-col gap-2">
        <LetterListHeader title={OUTSIDE_TITLE[locale]} countLabel={countText(t.guestLettersCount, count)} dot={OUTSIDE_BAR} />
        <ul className="flex flex-col gap-2">
          {count === 0 && <LetterListEmpty />}
          {letters.map((letter) =>
            letter.content === null ? (
              // 잠긴 편지: 보낸 사람 이름과 "12월 25일에 열려요"만
              <li key={letter.id} className={`${ROW} flex items-center gap-3 p-3.5`}>
                <span className={ICON_BOX} style={{ backgroundColor: UI_COLORS.surface, color: UI_COLORS.muted }}>
                  <Lock className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{t.letterFrom.replace("{name}", letter.senderName)}</p>
                  <p className="text-xs" style={{ color: UI_COLORS.muted }}>
                    {t.guestLettersLocked}
                  </p>
                </div>
              </li>
            ) : (
              <li key={letter.id}>
                <button
                  type="button"
                  onClick={() => onRead(letter)}
                  className={`${ROW} flex w-full items-center gap-3 p-3.5 text-left transition active:scale-[0.99]`}
                  style={PAPER_LOOK[letter.paper].tint}
                >
                  <span className={ICON_BOX} style={{ backgroundColor: `${UI_COLORS.accent}1a`, color: UI_COLORS.accent }}>
                    {opened.has(letter.id) ? <MailOpen className="size-5" aria-hidden="true" /> : <Mail className="size-5" aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{t.letterFrom.replace("{name}", letter.senderName)}</span>
                  <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
                </button>
              </li>
            ),
          )}
        </ul>
      </div>
    </section>
  );
}
