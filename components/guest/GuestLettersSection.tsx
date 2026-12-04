"use client";

// 편지함 "받은 편지" 탭 맨 위의 "마을 밖에서 온 편지" 카드입니다. (안 B, 12.3)
//  - 12.25 전: 받은 통수, 다음 집 단계까지 남은 통수, 보낸 사람 이름 (내용은 잠김)
//  - 12.25부터: 줄을 누르면 편지 읽기 창이 열립니다 (마을 안 편지와 같은 읽기 화면)
// 💡 잠금 전에는 데이터베이스가 내용을 아예 보내지 않습니다 (my_guest_letters, 마이그레이션 21).
//    그래서 화면에서 숨기는 것이 아니라, 브라우저에 내용이 도착하지 않습니다.
// 숨기기·신고 버튼은 만들지 않습니다 (12.3 사용자 결정).

import { useEffect, useState } from "react";
import { ChevronRight, Lock, Mail, MailOpen } from "lucide-react";
import { useMessages } from "@/i18n/LocaleContext";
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
}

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

export function GuestLettersSection({ villageId, isDemo, onRead }: GuestLettersSectionProps) {
  const t = useMessages();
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

  const count = letters.length;
  const next = lettersToNextLevel(count);
  const level = guestLevel(count);

  return (
    <section className="flex flex-col gap-2 rounded-2xl p-3" style={{ backgroundColor: "#fff3f6" }}>
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h3 className="text-sm font-bold">{t.guestLettersTitle}</h3>
        <span className="shrink-0 text-sm font-bold tabular-nums" style={{ color: UI_COLORS.accent }}>
          {t.guestLettersCount.replace("{n}", String(count))} · Lv.{level}
        </span>
      </div>
      <p className="px-1 text-xs" style={{ color: UI_COLORS.muted }}>
        {count === 0 ? t.guestLettersEmpty : next === null ? t.guestLettersMax : t.guestLettersNext.replace("{n}", String(next))}
      </p>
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
