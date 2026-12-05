// 커플 마을 질문지의 "질문 모음"과 답을 다루는 순수 함수들입니다. (로드맵 Task 018, D-14 확정 11.30)
//
// 규칙
//  - 질문 모음 23개: ⚡ 간단히 답하는 질문(1~10·21·22번), ⏳ 생각하는 질문(11~20·23번)
//    (12.5에 21~23번 추가 — 이미 저장된 번호가 바뀌지 않게 새 질문은 뒤에 붙입니다)
//  - 마을마다 ⚡ 5개 + ⏳ 4개를 데이터베이스가 한 번 뽑아 둡니다 (villages.couple_questions)
//  - 두 사람이 같은 질문 9개에 답한 뒤, 마지막에 상대에게 편지 1통 → 한 사람 10개, 둘이 20개, 하나에 5%
//
// 💡 질문 "문구"는 여기 두지 않고 i18n/messages.ts(일본어·한국어)에 둡니다.
//    데이터베이스에는 질문 번호만 저장하므로, 문구를 고쳐도 이미 저장된 답은 그대로 맞습니다.

/** 질문 모음의 질문 수 */
export const QUESTION_POOL_SIZE = 23;

/** 마을마다 뽑는 질문 수 (⚡ 5 + ⏳ 4) */
export const QUESTIONS_PER_VILLAGE = 9;

/** 질문 종류: quick = ⚡ 간단히 답하는 질문, deep = ⏳ 생각하는 질문 */
export type QuestionGroup = "quick" | "deep";

/** 답하는 방식: text = 글로 적기, choice = 🎲 A/B 고르기 (내 선택 + 상대의 선택 예상) */
export type QuestionType = "text" | "choice";

export type QuestionDef = {
  /** 질문 번호 (1~23). 데이터베이스 couple_answers.question_no 와 같은 값 */
  no: number;
  group: QuestionGroup;
  type: QuestionType;
};

/** ⚡ 간단히 답하는 질문 번호 (나머지는 ⏳ 생각하는 질문) — 데이터베이스 pick_couple_questions 와 같아야 합니다 */
const QUICK_QUESTIONS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 21, 22];

/** 🎲 선택형 질문 번호 (⚡ 8~10번, 22번) */
const CHOICE_QUESTIONS: readonly number[] = [8, 9, 10, 22];

/** 질문 모음 23개 (번호 순서) */
export const QUESTIONS: readonly QuestionDef[] = Array.from({ length: QUESTION_POOL_SIZE }, (_, i) => {
  const no = i + 1;
  return {
    no,
    group: QUICK_QUESTIONS.includes(no) ? "quick" : "deep",
    type: CHOICE_QUESTIONS.includes(no) ? "choice" : "text",
  } satisfies QuestionDef;
});

/** 번호로 질문을 찾습니다. 없는 번호면 null */
export function questionOf(no: number): QuestionDef | null {
  return QUESTIONS[no - 1] ?? null;
}

/**
 * 데이터베이스에서 읽은 질문 번호 목록을 안전하게 정리합니다.
 * 1~23 사이의 정수만 남기고, 겹치는 번호는 빼고, ⚡ 질문 먼저 → ⏳ 질문 순으로, 같은 종류 안에서는 작은 번호부터 줄 세웁니다.
 * (가벼운 질문부터 답하도록. 21·22번처럼 뒤에 붙은 ⚡ 질문도 ⏳ 질문보다 앞에 옵니다)
 */
export function normalizeQuestionSet(raw: readonly unknown[] | null | undefined): number[] {
  if (!raw) return [];
  const valid = raw.filter((n): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= QUESTION_POOL_SIZE);
  const groupRank = (no: number) => (questionOf(no)?.group === "quick" ? 0 : 1);
  return [...new Set(valid)].sort((a, b) => groupRank(a) - groupRank(b) || a - b);
}

// ── 🎲 선택형 답 ──

/** 선택지: a = 앞쪽, b = 뒤쪽 */
export type ChoiceKey = "a" | "b";

/** 🎲 답: 내 선택 + 상대가 고를 것 같은 것 */
export type ChoiceAnswer = { me: ChoiceKey; guess: ChoiceKey };

/**
 * 🎲 답을 데이터베이스 content 칸(글자)에 넣을 모양으로 바꿉니다. 예: {"me":"a","guess":"b"}
 * 💡 content 칸은 글자만 담을 수 있어서, 두 값을 JSON 글자로 묶어 저장합니다
 */
export function serializeChoice(answer: ChoiceAnswer): string {
  return JSON.stringify({ me: answer.me, guess: answer.guess });
}

/** 저장된 글자를 🎲 답으로 되돌립니다. 모양이 맞지 않으면 null */
export function parseChoice(content: string | null | undefined): ChoiceAnswer | null {
  if (!content) return null;
  try {
    const value: unknown = JSON.parse(content);
    if (typeof value !== "object" || value === null) return null;
    const { me, guess } = value as Record<string, unknown>;
    if (isChoiceKey(me) && isChoiceKey(guess)) return { me, guess };
    return null;
  } catch {
    return null;
  }
}

function isChoiceKey(value: unknown): value is ChoiceKey {
  return value === "a" || value === "b";
}

/**
 * 12.25 이후: 내가 "상대가 고를 것"을 맞혔는지.
 * 둘 중 하나라도 답이 없으면 null (비교할 수 없음)
 */
export function isGuessRight(mine: ChoiceAnswer | null, partners: ChoiceAnswer | null): boolean | null {
  if (!mine || !partners) return null;
  return mine.guess === partners.me;
}

// ── 진행 상황 ──

/** 질문 번호 → 답 내용 */
export type AnswerMap = Record<number, string>;

/** 이 마을의 질문 중 내가 답한 개수 */
export function answeredCount(questions: readonly number[], answers: AnswerMap): number {
  return questions.filter((no) => answers[no] !== undefined).length;
}

/** 질문을 모두 답했는지 (그래야 마지막 편지를 쓸 수 있음 — 데이터베이스도 questions_first 로 막습니다) */
export function allAnswered(questions: readonly number[], answers: AnswerMap): boolean {
  return questions.length > 0 && answeredCount(questions, answers) === questions.length;
}

/** 아직 답하지 않은 첫 질문의 순서(0부터). 다 답했으면 질문 수(= 편지 차례) */
export function firstUnansweredIndex(questions: readonly number[], answers: AnswerMap): number {
  const index = questions.findIndex((no) => answers[no] === undefined);
  return index === -1 ? questions.length : index;
}

/**
 * 12.25 전, 상대가 질문에 몇 개 답했는지 (12.4: 편지함의 "받은 편지"에 잠긴 줄로 보여 주려고)
 * 💡 보안 규칙 때문에 상대 답은 12.25 전에 한 줄도 읽을 수 없습니다. 대신 진행 개수(doneCount)는
 *    "마을의 모든 편지 + 모든 답"이라서, 거기서 내 것과 받은 편지를 빼면 상대 답 수가 남습니다.
 *    계산이 어긋나도 이상한 숫자가 보이지 않게 0 ~ 질문 수 사이로 자릅니다.
 */
export function partnerAnswerCount(input: {
  doneCount: number;
  myAnswerCount: number;
  /** 내가 상대에게 마지막 편지를 보냈는지 */
  mySentLetter: boolean;
  /** 상대에게서 받은 편지 수 (잠긴 편지 포함) */
  receivedLetterCount: number;
  /** 이 마을 질문 수 (9) */
  questionCount: number;
}): number {
  const rest = input.doneCount - input.myAnswerCount - (input.mySentLetter ? 1 : 0) - input.receivedLetterCount;
  return Math.min(Math.max(rest, 0), input.questionCount);
}

/** 글 답의 최대 글자 수 (데이터베이스 couple_answers.content 와 같음) */
export const ANSWER_MAX_LENGTH = 500;
