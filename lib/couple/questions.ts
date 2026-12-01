// 커플 마을 질문지의 "질문 모음"과 답을 다루는 순수 함수들입니다. (로드맵 Task 018, D-14 확정 11.30)
//
// 규칙
//  - 질문 모음 20개: 1~10번 ⚡ 간단히 답하는 질문, 11~20번 ⏳ 생각하는 질문
//  - 마을마다 ⚡ 5개 + ⏳ 4개를 데이터베이스가 한 번 뽑아 둡니다 (villages.couple_questions)
//  - 두 사람이 같은 질문 9개에 답한 뒤, 마지막에 상대에게 편지 1통 → 한 사람 10개, 둘이 20개, 하나에 5%
//
// 💡 질문 "문구"는 여기 두지 않고 i18n/messages.ts(일본어·한국어)에 둡니다.
//    데이터베이스에는 질문 번호만 저장하므로, 문구를 고쳐도 이미 저장된 답은 그대로 맞습니다.

/** 질문 모음의 질문 수 */
export const QUESTION_POOL_SIZE = 20;

/** 마을마다 뽑는 질문 수 (⚡ 5 + ⏳ 4) */
export const QUESTIONS_PER_VILLAGE = 9;

/** 한 사람이 내야 하는 개수: 질문 9개 + 마지막 편지 1통 */
export const ITEMS_PER_PERSON = QUESTIONS_PER_VILLAGE + 1;

/** 질문 종류: quick = ⚡ 간단히 답하는 질문, deep = ⏳ 생각하는 질문 */
export type QuestionGroup = "quick" | "deep";

/** 답하는 방식: text = 글로 적기, choice = 🎲 A/B 고르기 (내 선택 + 상대의 선택 예상) */
export type QuestionType = "text" | "choice";

export type QuestionDef = {
  /** 질문 번호 (1~20). 데이터베이스 couple_answers.question_no 와 같은 값 */
  no: number;
  group: QuestionGroup;
  type: QuestionType;
};

/** 🎲 선택형 질문 번호 (⚡ 8~10번) */
const CHOICE_QUESTIONS: readonly number[] = [8, 9, 10];

/** 질문 모음 20개 (번호 순서) */
export const QUESTIONS: readonly QuestionDef[] = Array.from({ length: QUESTION_POOL_SIZE }, (_, i) => {
  const no = i + 1;
  return {
    no,
    group: no <= 10 ? "quick" : "deep",
    type: CHOICE_QUESTIONS.includes(no) ? "choice" : "text",
  } satisfies QuestionDef;
});

/** 번호로 질문을 찾습니다. 없는 번호면 null */
export function questionOf(no: number): QuestionDef | null {
  return QUESTIONS[no - 1] ?? null;
}

/**
 * 데이터베이스에서 읽은 질문 번호 목록을 안전하게 정리합니다.
 * 1~20 사이의 정수만 남기고, 겹치는 번호는 빼고, 작은 번호부터 줄 세웁니다.
 * (⚡ 질문이 앞, ⏳ 질문이 뒤에 오게 됩니다 — 가벼운 질문부터 답하도록)
 */
export function normalizeQuestionSet(raw: readonly unknown[] | null | undefined): number[] {
  if (!raw) return [];
  const valid = raw.filter((n): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= QUESTION_POOL_SIZE);
  return [...new Set(valid)].sort((a, b) => a - b);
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

/** 글 답의 최대 글자 수 (데이터베이스 couple_answers.content 와 같음) */
export const ANSWER_MAX_LENGTH = 500;
