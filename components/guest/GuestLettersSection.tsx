"use client";

// 편지함 "받은 편지" 탭 맨 위의 "받은 편지로 꾸미는 내 집" 카드입니다. (안 B, 12.3 / 12.4 고침)
//  - 위: 내 집 단계와 다음 단계까지 남은 통수. 집 단계는 마을 사람 편지 + 마을 밖 편지를 합친 개수로 정해집니다 (12.4 미팅 규칙)
//    ⚠️ 12.4 이전에는 이 칸이 마을 밖 편지만 세서, 실제 집 단계·이름표 칩과 다른 Lv가 보였습니다 (12.4 사용자 확인 후 고침)
//  - 12.25 전에는 "스토리에 올리기" 버튼으로 공유 창을 바로 엽니다 (12.4 사용자 요청: 빈 칸에 안내 글만 있던 것)
//  - 아래: 마을 밖에서 온 편지 목록. 12.25 전에는 보낸 사람 이름만 (내용은 잠김)
//  - 12.25부터: 줄을 누르면 편지 읽기 창이 열립니다 (마을 안 편지와 같은 읽기 화면)
// 💡 잠금 전에는 데이터베이스가 내용을 아예 보내지 않습니다 (my_guest_letters, 마이그레이션 21).
//    그래서 화면에서 숨기는 것이 아니라, 브라우저에 내용이 도착하지 않습니다.
// 숨기기·신고 버튼은 만들지 않습니다 (12.3 사용자 결정).

import { useContext, useEffect, useState } from "react";
import { ChevronRight, Lock, Mail, MailOpen } from "lucide-react";
import { InstagramIcon } from "@/components/ui/InstagramIcon";
import { LocaleContext, useMessages } from "@/i18n/LocaleContext";
import type { Locale } from "@/i18n/messages";
import { countText } from "@/i18n/messages";
import { fetchMyGuestLetters, type GuestLetter } from "@/lib/guest/store";
import { guestLevel, lettersToNextLevel } from "@/lib/guest/levels";
import { UI_COLORS } from "@/lib/village/theme";
import { PAPER_LOOK } from "@/components/letters/paperLook";

interface GuestLettersSectionProps {
  villageId: string;
  /** 연습용 마을이면 데이터베이스를 부르지 않습니다 */
  isDemo: boolean;
  /** 잠금이 풀린 편지를 눌렀을 때 */
  onRead: (letter: GuestLetter) => void;
  /** 집 단계를 정하는 받은 편지 수 (마을 사람 편지 + 마을 밖 편지, 이름표 칩과 같은 값) */
  houseCount: number;
  /** 주면 "스토리에 올리기" 버튼을 보여 줍니다 (12.25 전에만) */
  onOpenStoryShare?: () => void;
  /** 커플 마을이면 "질문지 답은 세지 않아요" 설명으로 바꿉니다 (12.4: 포스트에선 답도 편지로 보여서 헷갈리기 쉬움) */
  couple?: boolean;
}

/**
 * 이 카드에만 쓰는 문구 (12.4 추가)
 * 💡 messages.ts에 넣으면 다른 작업 중인 영어 문구 파일(messagesEn.ts)의 모양 검사가 깨져서, 약관 문구(i18n/legal.ts)처럼 따로 둡니다
 */
const HOUSE_TEXT: Record<Locale, { title: string; note: string; coupleNote: string; outside: string }> = {
  ja: {
    title: "手紙で飾るわたしの家",
    note: "村のみんなからの手紙と、村の外からの手紙を合わせた数です",
    // 커플 마을: 질문지 답은 집 꾸미기에 세지 않음 (마지막 편지 + 마을 밖 편지만, 12.4 사용자 결정)
    coupleNote: "質問への回答は数えず、最後の手紙と村の外からの手紙を数えます",
    outside: "村の外から届いた手紙",
  },
  ko: {
    title: "받은 편지로 꾸미는 내 집",
    note: "마을 사람들의 편지와 마을 밖에서 온 편지를 합친 수예요",
    coupleNote: "질문지 답은 세지 않고, 마지막 편지와 마을 밖 편지만 세요",
    outside: "마을 밖에서 온 편지",
  },
  en: {
    title: "My house, decorated by letters",
    note: "Letters from your village and from outside are counted together",
    coupleNote: "Question answers don't count, only the final letter and letters from outside",
    outside: "Letters from outside the village",
  },
};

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

export function GuestLettersSection({ villageId, isDemo, onRead, houseCount, onOpenStoryShare, couple = false }: GuestLettersSectionProps) {
  const t = useMessages();
  const text = HOUSE_TEXT[useContext(LocaleContext)];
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

  // 집 단계·다음 단계는 합친 개수로, 목록은 마을 밖 편지만
  const count = letters.length;
  const next = lettersToNextLevel(houseCount);
  const level = guestLevel(houseCount);

  return (
    <section className="flex flex-col gap-2 rounded-2xl p-3" style={{ backgroundColor: "#fff3f6" }}>
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h3 className="text-sm font-bold">{text.title}</h3>
        <span className="shrink-0 text-sm font-bold tabular-nums" style={{ color: UI_COLORS.accent }}>
          {countText(t.guestLettersCount, houseCount)} · Lv.{level}
        </span>
      </div>
      <p className="px-1 text-xs" style={{ color: UI_COLORS.muted }}>
        {next === null ? t.guestLettersMax : t.guestLettersNext.replace("{n}", String(next))}
        <br />
        <span className="text-[11px]">{couple ? text.coupleNote : text.note}</span>
      </p>
      {onOpenStoryShare && (
        <button
          type="button"
          onClick={onOpenStoryShare}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white transition active:scale-[0.98]"
          // 스토리 공유 창의 버튼과 같은 인스타 느낌의 색
          style={{ background: "linear-gradient(90deg, #7b3fe4, #e1306c, #f77737)" }}
        >
          <InstagramIcon className="size-4" aria-hidden="true" />
          {t.storyShareButton}
        </button>
      )}
      <div className="mt-1 flex items-baseline justify-between gap-2 px-1">
        <h4 className="text-xs font-bold">{text.outside}</h4>
        <span className="shrink-0 text-xs font-semibold tabular-nums" style={{ color: UI_COLORS.muted }}>
          {countText(t.guestLettersCount, count)}
        </span>
      </div>
      {count === 0 && (
        <p className="px-1 text-xs" style={{ color: UI_COLORS.muted }}>
          {t.guestLettersEmpty}
        </p>
      )}
      {count > 0 && (
        <ul className="flex flex-col gap-1.5">
          {letters.map((letter) =>
            letter.content === null ? (
              // 잠긴 편지: 보낸 사람 이름과 "12월 25일에 열려요"만
              <li key={letter.id} className="flex items-center gap-3 rounded-xl bg-white p-3">
                <Lock className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{t.letterFrom.replace("{name}", letter.senderName)}</span>
                <span className="shrink-0 text-xs" style={{ color: UI_COLORS.muted }}>
                  {t.guestLettersLocked}
                </span>
              </li>
            ) : (
              <li key={letter.id}>
                <button
                  type="button"
                  onClick={() => onRead(letter)}
                  className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition active:scale-[0.99]"
                  style={PAPER_LOOK[letter.paper].tint}
                >
                  {opened.has(letter.id) ? (
                    <MailOpen className="size-4 shrink-0" style={{ color: UI_COLORS.accent }} aria-hidden="true" />
                  ) : (
                    <Mail className="size-4 shrink-0" style={{ color: UI_COLORS.accent }} aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{t.letterFrom.replace("{name}", letter.senderName)}</span>
                  <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}
