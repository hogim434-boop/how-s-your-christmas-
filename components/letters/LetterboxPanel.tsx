"use client";

// 편지함 창 안의 내용입니다. (F005 편지 확인하기, F006 편지 수정·삭제)
// 탭 2개: 받은 편지 / 보낸 편지
//  - 받은 편지: 12.25 전에는 "잠긴 편지"와 남은 날만 보입니다. 누가 보냈는지, 무슨 내용인지는 보이지 않습니다.
//    12.25부터는 줄을 누르면 편지 읽기 창이 열립니다 (로드맵 Task 015).
//    아직 안 연 편지는 내용을 미리 보여 주지 않고 "안 읽음" 표시만, 열어 본 편지는 내용 한 줄 미리보기를 보여 줍니다.
//  - 보낸 편지: 받는 사람과 미리보기, 수정·삭제 버튼. 삭제는 한 번 더 물어봅니다.
//  - 12.25부터는 수정·삭제가 끝나므로 버튼을 숨깁니다.
//  - 커플 마을(12.4): 질문지 답도 편지로 칩니다. 보낸 편지 = 내 답 + 마지막 편지,
//    받은 편지 = 상대 답(12.25 전에는 잠긴 줄) + 상대 편지. 답은 [고치기]만 있고 지우기는 없습니다.

import { useContext, useState, type ReactNode } from "react";
import { ChevronRight, Lock, Mail, MailOpen, Pencil, Trash2 } from "lucide-react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { LocaleContext, useMessages } from "@/i18n/LocaleContext";
import { countText, type Locale } from "@/i18n/messages";
import type { ReceivedLetter } from "@/lib/letters/types";
import type { PaperKey } from "@/lib/letters/papers";
import { isUnread, unreadCount } from "@/lib/letters/reading";
import { letterPreview } from "@/lib/letters/rules";
import { PAPER_LOOK } from "./paperLook";
import { UI_COLORS } from "@/lib/village/theme";
import { TEXT_BUTTON } from "@/components/ui/styles";
import { Sentences } from "@/components/ui/Sentences";
import { LetterListEmpty, LetterListHeader } from "./LetterListHeader";

/** 보낸 편지 한 줄에 필요한 정보 */
export type SentLetterRow = {
  recipientId: string;
  recipientName: string;
  content: string;
  /** 어떤 편지지에 썼는지 */
  paper: PaperKey;
  edited: boolean;
};

/** 커플 마을 답 한 줄 */
export type AnswerRow = {
  /** 몇 번째 질문인지 (0부터) */
  step: number;
  /** 질문 문구 */
  question: string;
  /** 답 미리보기 (🎲 답은 "내 선택 · 예상"으로 풀어서) */
  preview: string;
};

/** 커플 마을일 때만 넘기는 값 */
export type CoupleLetterbox = {
  partnerName: string;
  /** 내가 답한 질문들 */
  sentAnswers: AnswerRow[];
  /** 12.25 전: 상대가 답한 개수 (내용은 받을 수 없어 잠긴 줄로만) */
  lockedAnswerCount: number;
  /** 12.25 후: 상대의 답 */
  receivedAnswers: AnswerRow[];
  /** 내 답 [고치기]: 그 질문부터 질문지를 엽니다 */
  onEditAnswer: (step: number) => void;
  /** 상대 답 줄을 누르면 "둘의 답 보기"를 엽니다 */
  onOpenAnswers: () => void;
};

interface LetterboxPanelProps {
  received: ReceivedLetter[];
  sent: SentLetterRow[];
  /** true면 아직 12.25 전 (받은 편지는 잠김, 보낸 편지는 수정·삭제 가능) */
  locked: boolean;
  /** 크리스마스까지 남은 날 */
  daysLeft: number;
  /** 받은 편지 줄을 눌렀을 때 (잠금이 풀린 편지만 누를 수 있습니다) */
  onRead: (letterId: string) => void;
  onEdit: (recipientId: string) => void;
  onDelete: (recipientId: string) => void;
  /** 받은 편지 탭 맨 위에 넣을 "마을 밖에서 온 편지" 카드 (안 B, 12.3) */
  guestSection?: ReactNode;
  /** 커플 마을이면 질문지 답도 편지처럼 함께 보여 줍니다 (12.4) */
  couple?: CoupleLetterbox;
}

type Tab = "received" | "sent";

/** 마을 안 편지 칸 제목 (마을 밖 편지 칸과 나누려고, 12.5 사용자 요청) */
const VILLAGE_TITLE: Record<Locale, { village: string; partner: string }> = {
  ja: { village: "村のみんなから届いた手紙", partner: "恋人から届いた手紙" },
  ko: { village: "마을 사람들에게서 온 편지", partner: "연인에게서 온 편지" },
  en: { village: "Letters from your village", partner: "Letters from your partner" },
  zh: { village: "小镇居民寄来的信", partner: "另一半寄来的信" },
  "zh-TW": { village: "小鎮居民寄來的信", partner: "另一半寄來的信" },
};

export function LetterboxPanel({ received, sent, locked, daysLeft, onRead, onEdit, onDelete, guestSection, couple }: LetterboxPanelProps) {
  const t = useMessages();
  const [tab, setTab] = useState<Tab>("received");
  const locale = useContext(LocaleContext);
  // 지금 "정말 지울까요?"를 묻고 있는 편지 (없으면 null)
  const [confirming, setConfirming] = useState<string | null>(null);
  // 아직 열어 보지 않은 편지 수 (잠긴 편지는 세지 않습니다)
  const unread = unreadCount(received);

  /** 편지 한 줄의 공통 모양: 흰 카드 + 옅은 테두리 */
  const row = "rounded-2xl border border-[#e6e8f0] bg-white";
  /** 줄 앞의 둥근 네모 아이콘 칸 */
  const iconBox = "flex size-10 shrink-0 items-center justify-center rounded-xl";
  const empty = (text: string) => (
    <li className="py-10 text-center text-sm" style={{ color: UI_COLORS.muted }}>
      <Sentences text={text} />
    </li>
  );
  // 잠긴 편지 한 줄: 보낸 사람·내용 없이 자물쇠와 남은 날만 (누를 수 없음)
  const lockedRow = (key: string) => (
    <li key={key} className={`${row} flex items-start gap-3 p-3.5`}>
      <span className={iconBox} style={{ backgroundColor: UI_COLORS.surface, color: UI_COLORS.muted }}>
        <Lock className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 self-center">
        <p className="text-sm font-semibold">{t.letterLocked}</p>
        <p className="text-xs" style={{ color: UI_COLORS.muted }}>
          {countText(t.letterLockedUntil, daysLeft)}
        </p>
      </div>
    </li>
  );
  // 답 한 줄의 글자 부분: "질문 n" 꼬리표 + 질문 문구, 그 아래 답 미리보기
  const answerText = (answer: AnswerRow) => (
    <>
      <span className="flex items-center gap-2 text-sm font-semibold">
        <span
          className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
          style={{ backgroundColor: UI_COLORS.surface, color: UI_COLORS.muted }}
        >
          {t.coupleStep.replace("{n}", String(answer.step + 1))}
        </span>
        <span className="min-w-0 truncate">{answer.question}</span>
      </span>
      <span className="mt-0.5 block break-words text-sm leading-relaxed" style={{ color: UI_COLORS.muted }}>
        {answer.preview}
      </span>
    </>
  );
  // 탭 숫자: 커플 마을은 답도 편지로 셉니다
  const receivedTotal = received.length + (couple ? (locked ? couple.lockedAnswerCount : couple.receivedAnswers.length) : 0);
  const sentTotal = sent.length + (couple?.sentAnswers.length ?? 0);

  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl
        ariaLabel={t.letterbox}
        value={tab}
        onChange={setTab}
        options={[
          // 안 읽은 편지가 있으면 빨간 점(●)을 붙여 알려 줍니다
          { value: "received", label: `${t.letterboxReceived} ${receivedTotal}${unread > 0 ? " ●" : ""}` },
          { value: "sent", label: `${t.letterboxSent} ${sentTotal}` },
        ]}
      />

      {tab === "received" && guestSection}
      {/* 마을 밖 편지 칸이 있으면: 마을 안 편지에도 제목 줄을 달아 두 칸을 확실히 나눕니다 (12.5) */}
      {tab === "received" && guestSection && (
        <div className="mt-2">
          <LetterListHeader
            title={couple ? VILLAGE_TITLE[locale].partner : VILLAGE_TITLE[locale].village}
            countLabel={countText(t.guestLettersCount, receivedTotal)}
            dot={UI_COLORS.navy}
          />
        </div>
      )}
      {tab === "received" && (
        <ul className="flex flex-col gap-2">
          {receivedTotal === 0 && (guestSection ? <LetterListEmpty /> : empty(t.letterboxEmptyReceived))}
          {/* 커플 마을: 상대의 답. 12.25 전에는 개수만큼 잠긴 줄, 12.25부터는 누르면 둘의 답 보기 */}
          {couple &&
            (locked
              ? Array.from({ length: couple.lockedAnswerCount }, (_, i) => lockedRow(`answer-${i}`))
              : couple.receivedAnswers.map((answer) => (
                  <li key={`answer-${answer.step}`}>
                    <button
                      type="button"
                      onClick={couple.onOpenAnswers}
                      className={`${row} flex w-full items-center gap-3 p-3.5 text-left transition active:scale-[0.99]`}
                    >
                      <span className={iconBox} style={{ backgroundColor: `${UI_COLORS.accent}1a`, color: UI_COLORS.accent }}>
                        <MailOpen className="size-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">{answerText(answer)}</span>
                      <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
                    </button>
                  </li>
                )))}
          {received.map((letter) =>
            letter.content === null ? (
              lockedRow(letter.id)
            ) : (
              // 잠금이 풀린 편지: 줄 전체가 버튼입니다. 누르면 편지 읽기 창이 열립니다
              <li key={letter.id}>
                <button
                  type="button"
                  onClick={() => onRead(letter.id)}
                  className={`${row} flex w-full items-center gap-3 p-3.5 text-left transition active:scale-[0.99]`}
                  // 보낸 사람이 고른 편지지의 밝은 색(tint)으로 보여 줍니다 (진한 편지지도 글자가 잘 읽히게)
                  style={letter.paper ? PAPER_LOOK[letter.paper].tint : undefined}
                >
                  <span className={iconBox} style={{ backgroundColor: `${UI_COLORS.accent}1a`, color: UI_COLORS.accent }}>
                    {isUnread(letter) ? <Mail className="size-5" aria-hidden="true" /> : <MailOpen className="size-5" aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <span className="min-w-0 truncate">{t.letterFrom.replace("{name}", letter.senderName ?? "")}</span>
                      {isUnread(letter) && (
                        <span
                          className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white"
                          style={{ backgroundColor: UI_COLORS.accent }}
                        >
                          {t.letterUnread}
                        </span>
                      )}
                    </span>
                    {/* 안 읽은 편지는 내용을 미리 보여 주지 않습니다 (열어 보는 즐거움을 남겨 둡니다) */}
                    <span className="mt-0.5 block truncate text-sm" style={{ color: UI_COLORS.muted }}>
                      {isUnread(letter) ? t.letterTapToOpen : letterPreview(letter.content)}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
                </button>
              </li>
            ),
          )}
        </ul>
      )}

      {/* 12.25부터는 고치기·지우기가 끝났다는 것을 알려 줍니다 (버튼이 왜 없는지 알 수 있게) */}
      {tab === "sent" && !locked && sentTotal > 0 && (
        <p className="px-1 text-xs" style={{ color: UI_COLORS.muted }}>
          {t.lettersClosed}
        </p>
      )}
      {tab === "sent" && (
        <ul className="flex flex-col gap-2">
          {sentTotal === 0 &&
            empty(couple ? t.coupleEmptySent.replace("{name}", couple.partnerName) : t.letterboxEmptySent)}
          {/* 커플 마을: 내가 담은 답. 12.25 전에는 [고치기]만 (답은 지우는 기능이 없고, 지우면 트리 진행이 줄어듦) */}
          {couple?.sentAnswers.map((answer) => (
            <li key={`answer-${answer.step}`} className={`${row} flex flex-col overflow-hidden`}>
              <div className="min-w-0 px-4 pb-2 pt-3.5">{answerText(answer)}</div>
              {locked && (
                <div className="flex justify-end border-t border-[#eef0f5] px-1.5 py-1">
                  <button type="button" onClick={() => couple.onEditAnswer(answer.step)} className={TEXT_BUTTON}>
                    <Pencil className="size-4" aria-hidden="true" />
                    {t.edit}
                  </button>
                </div>
              )}
            </li>
          ))}
          {sent.map((letter) => (
            <li key={letter.recipientId} className={`${row} flex flex-col overflow-hidden`}>
              <div className="min-w-0 px-4 pb-2 pt-3.5">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  {/* 고른 편지지 색 점 */}
                  <span
                    aria-hidden="true"
                    className="size-3 shrink-0 rounded-full ring-1 ring-black/10"
                    style={PAPER_LOOK[letter.paper].chip}
                  />
                  {t.letterTo.replace("{name}", letter.recipientName)}
                  {letter.edited && (
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: UI_COLORS.surface, color: UI_COLORS.muted }}
                    >
                      {t.letterEditedMark}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 break-words text-sm leading-relaxed" style={{ color: UI_COLORS.muted }}>
                  {letterPreview(letter.content)}
                </p>
              </div>

              {/* 수정·삭제는 12.25 전까지만 */}
              {locked &&
                (confirming === letter.recipientId ? (
                  // 삭제 확인 단계: 창을 하나 더 띄우지 않고, 이 줄 안에서 다시 물어봅니다
                  <div
                    className="flex items-center justify-between gap-2 py-1 pl-4 pr-1.5"
                    style={{ backgroundColor: `${UI_COLORS.accent}12` }}
                    role="alert"
                  >
                    <p className="min-w-0 text-[13px] font-semibold" style={{ color: UI_COLORS.accent }}>
                      {t.letterDeleteConfirm}
                    </p>
                    <div className="flex shrink-0">
                      <button type="button" onClick={() => setConfirming(null)} className={TEXT_BUTTON}>
                        {t.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirming(null);
                          onDelete(letter.recipientId);
                        }}
                        className={TEXT_BUTTON}
                        style={{ color: UI_COLORS.accent }}
                      >
                        {t.letterDelete}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-end border-t border-[#eef0f5] px-1.5 py-1">
                    <button type="button" onClick={() => onEdit(letter.recipientId)} className={TEXT_BUTTON}>
                      <Pencil className="size-4" aria-hidden="true" />
                      {t.edit}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(letter.recipientId)}
                      className={TEXT_BUTTON}
                      style={{ color: UI_COLORS.accent }}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                      {t.letterDelete}
                    </button>
                  </div>
                ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
