"use client";

// 커플 마을의 질문지 창 안의 내용입니다. (F009, 로드맵 Task 018, D-14 확정 11.30)
// 커플 마을에서 상대의 우체통을 누르면 편지 쓰기 대신 이 창이 열립니다.
//
//  - 한 장에 질문 하나씩, 위에 "질문 3"처럼 이름만 보여 줍니다 (질문 9개 + 마지막 장 = 편지). 진행 막대는 두지 않습니다
//  - 글 질문은 글로, 🎲 질문은 "내 선택"과 "상대의 선택 예상"을 A/B 버튼으로 고릅니다
//  - 답을 저장하면 카드가 봉투에 담기는 연출이 나오고 창이 닫힙니다 (12.1 사용자 요청: 한 번에 몰아서 하지 않도록).
//    다음 질문은 우체통이나 내 편지함의 질문지 카드를 다시 누르면 나옵니다. 시간 제한은 없습니다 ("하루에 하나씩" 규칙은 12.1에 폐기)
//  - 9개를 다 답하면 마지막 장에서 편지 쓰기로 넘어갑니다 (편지 쓰기 창은 원래 것을 그대로 씁니다)
//  - 12.25 전까지는 이미 낸 답도 고칠 수 있습니다
//
// 이 부품은 "저장 버튼을 누르면 onSave(질문 번호, 내용)를 부른다"까지만 합니다. 어디에 저장하는지는 모릅니다.

import { useState } from "react";
import { PAPER_LOOK } from "@/components/letters/paperLook";
import { ChevronLeft, ChevronRight, Lock, Mail } from "lucide-react";
import { PRIMARY_BUTTON } from "@/components/ui/styles";
import { useMessages } from "@/i18n/LocaleContext";
import {
  allAnswered,
  ANSWER_MAX_LENGTH,
  answeredCount,
  firstUnansweredIndex,
  parseChoice,
  questionOf,
  serializeChoice,
  type AnswerMap,
  type ChoiceKey,
} from "@/lib/couple/questions";
import { UI_COLORS } from "@/lib/village/theme";

/** 봉투에 담기는 연출 시간 (편지 보내기 연출과 같음, components/letters/LetterForm.tsx) */
const SEAL_ANIMATION_MS = 1300;

interface QuestionSheetProps {
  /** 이 마을에 뽑힌 질문 번호 9개 */
  questions: readonly number[];
  /** 내가 이미 낸 답 */
  answers: AnswerMap;
  /** 상대 이름 */
  partnerName: string;
  /** 상대에게 마지막 편지를 이미 보냈는지 */
  letterSent: boolean;
  /** 답 하나를 저장합니다. 저장되면 true */
  onSave: (questionNo: number, content: string) => Promise<boolean>;
  /** 마지막 장의 "편지 쓰기"를 눌렀을 때 */
  onWriteLetter: () => void;
}

export function QuestionSheet({ questions, answers, partnerName, letterSent, onSave, onWriteLetter }: QuestionSheetProps) {
  const t = useMessages();
  // 지금 보고 있는 장 (0부터). 처음 열면 아직 답하지 않은 첫 질문으로 (다 답했으면 편지 장)
  const [index, setIndex] = useState(() => firstUnansweredIndex(questions, answers));
  const isLetterStep = index >= questions.length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <p className="shrink-0 px-1 text-[13px] leading-relaxed" style={{ color: UI_COLORS.muted }}>
        {t.coupleIntro.replace("{name}", partnerName)}
      </p>

      {/* 지금 장의 이름: "질문 3" / "마지막 편지".
          💡 "3 / 10"과 점 10개를 쓰던 것을 없앴습니다 (12.1 사용자 요청: 진행 막대처럼 보여 한 번에 끝내고 싶게 만듦) */}
      <span className="shrink-0 px-1 text-sm font-semibold" style={{ color: UI_COLORS.navy }}>
        {isLetterStep ? t.coupleLetterLabel : t.coupleStep.replace("{n}", String(index + 1))}
      </span>

      {isLetterStep ? (
        <LetterStep
          questions={questions}
          answers={answers}
          partnerName={partnerName}
          letterSent={letterSent}
          onWriteLetter={onWriteLetter}
        />
      ) : (
        // key: 다른 질문으로 넘어가면 입력칸을 그 질문의 답으로 새로 시작합니다
        <QuestionCard
          key={questions[index]}
          questionNo={questions[index]}
          saved={answers[questions[index]]}
          partnerName={partnerName}
          // 저장되면 부모(VillageView)가 창을 닫습니다. 그래서 여기서 다음 질문으로 넘기지 않습니다
          onSave={(content) => onSave(questions[index], content)}
        />
      )}

      {/* 이전·다음 장 */}
      <div className="flex shrink-0 items-center justify-between">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className="flex min-h-11 items-center gap-1 rounded-xl px-3 text-sm font-semibold transition active:bg-black/5 disabled:opacity-30"
          style={{ color: UI_COLORS.navy }}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {t.couplePrev}
        </button>
        <button
          type="button"
          // 아직 답하지 않은 질문은 건너뛸 수 없습니다 (차례대로 답하고, 편지는 마지막에)
          disabled={isLetterStep || answers[questions[index]] === undefined}
          onClick={() => setIndex((i) => Math.min(questions.length, i + 1))}
          className="flex min-h-11 items-center gap-1 rounded-xl px-3 text-sm font-semibold transition active:bg-black/5 disabled:opacity-30"
          style={{ color: UI_COLORS.navy }}
        >
          {t.coupleNext}
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** 질문 한 장 */
function QuestionCard({
  questionNo,
  saved,
  partnerName,
  onSave,
}: {
  questionNo: number;
  /** 이미 낸 답 (없으면 undefined) */
  saved: string | undefined;
  partnerName: string;
  /** 저장되면 true (true면 부모가 창을 닫습니다) */
  onSave: (content: string) => Promise<boolean>;
}) {
  const t = useMessages();
  const def = questionOf(questionNo);
  const text = t.coupleQuestions[questionNo - 1];
  const isChoice = def?.type === "choice";
  // 글 답과 🎲 답. 이미 낸 답이 있으면 그것으로 시작합니다
  const [content, setContent] = useState(isChoice ? "" : (saved ?? ""));
  const savedChoice = isChoice ? parseChoice(saved) : null;
  const [me, setMe] = useState<ChoiceKey | null>(savedChoice?.me ?? null);
  const [guess, setGuess] = useState<ChoiceKey | null>(savedChoice?.guess ?? null);
  const [busy, setBusy] = useState(false);
  // 봉투에 담는 연출이 진행 중인지
  const [sealing, setSealing] = useState(false);

  // 저장할 값: 🎲는 두 줄을 다 골라야, 글은 빈칸이 아니고 500자 이하여야 합니다
  const value = isChoice ? (me && guess ? serializeChoice({ me, guess }) : null) : content.trim() ? content : null;
  const tooLong = !isChoice && [...content].length > ANSWER_MAX_LENGTH;
  const unchanged = value !== null && value === saved;
  const canSave = value !== null && !tooLong && !unchanged && !busy;

  return (
    <form
      className="relative flex min-h-0 flex-1 flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!canSave || value === null) return;
        setBusy(true);
        // 카드가 접혀 봉투에 담기는 연출을 보여 준 뒤 저장합니다 ("동작 줄이기"를 켠 사람은 연출 없이 바로)
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!reduced) {
          setSealing(true);
          await new Promise((resolve) => setTimeout(resolve, SEAL_ANIMATION_MS));
        }
        const ok = await onSave(value);
        // 저장에 실패하면 카드를 다시 보여 줍니다 (쓴 답은 그대로 남아 있음)
        if (!ok) {
          setSealing(false);
          setBusy(false);
        }
      }}
    >
      <div
        // 저장을 누르면 카드가 작게 접히며 사라집니다 (편지 보내기와 같은 움직임, app/globals.css의 letter-fold)
        className={
          "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-[20px] bg-white px-5 py-5 shadow-[0_2px_12px_rgba(20,26,54,0.08)] " +
          (sealing ? "animate-[letter-fold_450ms_ease-in_forwards]" : "")
        }
      >
        <p className="shrink-0 text-[17px] font-semibold leading-snug" style={{ color: UI_COLORS.navy }}>
          {text.q}
        </p>

        {isChoice ? (
          <div className="flex flex-col gap-4">
            <ChoiceRow label={t.coupleChoiceMe} a={text.a ?? "A"} b={text.b ?? "B"} value={me} onChange={setMe} />
            <ChoiceRow
              label={t.coupleChoiceGuess.replace("{name}", partnerName)}
              a={text.a ?? "A"}
              b={text.b ?? "B"}
              value={guess}
              onChange={setGuess}
            />
          </div>
        ) : (
          <>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t.couplePlaceholder}
              aria-label={text.q}
              // text-base(16px): 아이폰은 글자가 16px보다 작으면 입력할 때 화면을 확대해 버립니다
              className="min-h-32 w-full flex-1 resize-none rounded-xl p-3 text-base outline-none placeholder:text-black/25"
              style={{ backgroundColor: UI_COLORS.surface }}
            />
            <p
              className={`shrink-0 text-right text-xs tabular-nums ${tooLong ? "font-semibold" : ""}`}
              style={{ color: tooLong ? UI_COLORS.accent : UI_COLORS.muted }}
            >
              {[...content].length} / {ANSWER_MAX_LENGTH}
            </p>
          </>
        )}
      </div>

      <p className="flex shrink-0 items-center gap-1.5 px-1 text-xs" style={{ color: UI_COLORS.muted }}>
        <Lock className="size-3.5 shrink-0" aria-hidden="true" />
        {t.coupleLockNote}
      </p>
      <button type="submit" disabled={!canSave} className={`${PRIMARY_BUTTON} shrink-0`}>
        {saved === undefined ? t.coupleSaveNext : t.coupleSaveEdit}
      </button>

      {/* ── 봉투에 담기는 연출: 봉투가 나타나 아래(우체통 쪽)로 들어갑니다 (편지 보내기 연출과 같은 모양) ── */}
      {sealing && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" role="status" aria-label={t.coupleSealing}>
          <div className="relative h-24 w-36 animate-[envelope-send_1300ms_cubic-bezier(0.5,0,0.7,0.4)_forwards] overflow-hidden rounded-2xl bg-white shadow-[0_12px_32px_rgba(20,26,54,0.28)]">
            <span className="absolute inset-0" style={{ backgroundColor: PAPER_LOOK.snow.swatch, opacity: 0.35 }} />
            <span
              className="absolute inset-x-0 top-0 h-14"
              style={{ backgroundColor: PAPER_LOOK.snow.swatch, clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
            />
            <span className="absolute left-1/2 top-11 size-5 -translate-x-1/2 rounded-full ring-2 ring-white" style={{ backgroundColor: UI_COLORS.accent }} />
          </div>
        </div>
      )}
    </form>
  );
}

/** 🎲 A/B 고르기 한 줄 */
function ChoiceRow({
  label,
  a,
  b,
  value,
  onChange,
}: {
  label: string;
  a: string;
  b: string;
  value: ChoiceKey | null;
  onChange: (key: ChoiceKey) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-semibold" style={{ color: UI_COLORS.muted }}>
        {label}
      </span>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2">
        {(["a", "b"] as const).map((key) => {
          const selected = value === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(key)}
              className="min-h-14 rounded-xl px-3 py-2 text-sm font-semibold leading-snug transition active:scale-[0.98]"
              style={{
                backgroundColor: selected ? UI_COLORS.navy : UI_COLORS.surface,
                color: selected ? "#ffffff" : UI_COLORS.navy,
              }}
            >
              {key === "a" ? a : b}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 마지막 장: 편지 쓰기로 넘어가기 (질문을 다 답해야 열림) */
function LetterStep({
  questions,
  answers,
  partnerName,
  letterSent,
  onWriteLetter,
}: {
  questions: readonly number[];
  answers: AnswerMap;
  partnerName: string;
  letterSent: boolean;
  onWriteLetter: () => void;
}) {
  const t = useMessages();
  const ready = allAnswered(questions, answers);
  const remaining = questions.length - answeredCount(questions, answers);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-[20px] bg-white px-5 py-8 text-center shadow-[0_2px_12px_rgba(20,26,54,0.08)]">
        <Mail className="size-9" style={{ color: ready ? UI_COLORS.accent : "#c9ccd8" }} aria-hidden="true" />
        <p className="text-[17px] font-semibold leading-snug" style={{ color: UI_COLORS.navy }}>
          {ready ? t.coupleLetterStep.replace("{name}", partnerName) : t.coupleLetterLocked.replace("{n}", String(remaining))}
        </p>
      </div>
      <button type="button" disabled={!ready} onClick={onWriteLetter} className={`${PRIMARY_BUTTON} shrink-0`}>
        <Mail className="size-4" aria-hidden="true" />
        {letterSent ? t.coupleLetterEdit : t.coupleLetterButton}
      </button>
    </div>
  );
}
