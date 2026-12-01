"use client";

// 12.25 이후: 커플 마을의 질문마다 나와 상대의 답을 나란히 보여 줍니다. (F009, 로드맵 Task 018)
// 🎲 질문은 "상대의 선택을 맞혔는지"도 함께 보여 줍니다.
// 💡 상대의 답은 12.25 전에는 데이터베이스가 아예 내려주지 않습니다. 이 화면은 내려온 답을 보여 주기만 합니다.

import { Check, X } from "lucide-react";
import { useMessages } from "@/i18n/LocaleContext";
import { isGuessRight, parseChoice, questionOf, type AnswerMap, type ChoiceAnswer } from "@/lib/couple/questions";
import { UI_COLORS } from "@/lib/village/theme";

interface CoupleAnswersViewProps {
  questions: readonly number[];
  myAnswers: AnswerMap;
  partnerAnswers: AnswerMap;
  partnerName: string;
}

export function CoupleAnswersView({ questions, myAnswers, partnerAnswers, partnerName }: CoupleAnswersViewProps) {
  const t = useMessages();
  return (
    <ul className="flex flex-col gap-3">
      {questions.map((no) => {
        const text = t.coupleQuestions[no - 1];
        const isChoice = questionOf(no)?.type === "choice";
        // 🎲 답을 사람이 읽는 글로: 고른 선택지의 문구
        const choiceText = (answer: ChoiceAnswer | null) =>
          answer ? (answer.me === "a" ? text.a : text.b) ?? null : null;
        const mine = isChoice ? parseChoice(myAnswers[no]) : null;
        const partners = isChoice ? parseChoice(partnerAnswers[no]) : null;
        const myText = isChoice ? choiceText(mine) : (myAnswers[no] ?? null);
        const partnerText = isChoice ? choiceText(partners) : (partnerAnswers[no] ?? null);
        const right = isChoice ? isGuessRight(mine, partners) : null;
        return (
          <li key={no} className="flex flex-col gap-2 rounded-2xl p-4" style={{ backgroundColor: UI_COLORS.surface }}>
            <p className="text-[15px] font-semibold leading-snug" style={{ color: UI_COLORS.navy }}>
              {isChoice && "🎲 "}
              {text.q}
            </p>
            <AnswerLine who={t.coupleMe} text={myText} empty={t.coupleNoAnswer} />
            <AnswerLine who={partnerName} text={partnerText} empty={t.coupleNoAnswer} />
            {right !== null && (
              <p
                className="flex items-center gap-1 text-[13px] font-semibold"
                style={{ color: right ? UI_COLORS.accent : UI_COLORS.muted }}
              >
                {right ? <Check className="size-4" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
                {right ? t.coupleGuessRight : t.coupleGuessWrong}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function AnswerLine({ who, text, empty }: { who: string; text: string | null; empty: string }) {
  return (
    <div className="flex gap-3 rounded-xl bg-white px-3 py-2.5 text-sm">
      <span className="w-14 shrink-0 truncate font-semibold" style={{ color: UI_COLORS.muted }}>
        {who}
      </span>
      <span className="min-w-0 whitespace-pre-wrap break-words" style={{ color: text ? UI_COLORS.navy : UI_COLORS.muted }}>
        {text ?? empty}
      </span>
    </div>
  );
}
