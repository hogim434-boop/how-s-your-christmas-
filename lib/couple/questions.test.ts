import { describe, expect, it } from "vitest";
import { getMessages, LOCALES } from "@/i18n/messages";
import {
  allAnswered,
  answeredCount,
  firstUnansweredIndex,
  isGuessRight,
  normalizeQuestionSet,
  parseChoice,
  partnerAnswerCount,
  QUESTIONS,
  questionOf,
  serializeChoice,
} from "./questions";

describe("질문 모음", () => {
  it("23개: 1~10·21·22 ⚡, 11~20·23 ⏳, 🎲는 8·9·10·22번", () => {
    expect(QUESTIONS).toHaveLength(23);
    expect(QUESTIONS.filter((q) => q.group === "quick").map((q) => q.no)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 21, 22]);
    expect(QUESTIONS.filter((q) => q.type === "choice").map((q) => q.no)).toEqual([8, 9, 10, 22]);
    expect(questionOf(11)?.group).toBe("deep");
    expect(questionOf(23)?.group).toBe("deep");
    expect(questionOf(0)).toBeNull();
    expect(questionOf(24)).toBeNull();
  });

  it("모든 언어의 문구가 23개 모두 있고, 🎲는 선택지 두 개가 있음", () => {
    for (const locale of LOCALES) {
      const texts = getMessages(locale).coupleQuestions;
      expect(texts).toHaveLength(23);
      for (const q of QUESTIONS) {
        const text = texts[q.no - 1];
        expect(text.q.trim().length).toBeGreaterThan(0);
        if (q.type === "choice") {
          expect(text.a?.trim()).toBeTruthy();
          expect(text.b?.trim()).toBeTruthy();
        }
      }
    }
  });
});

describe("normalizeQuestionSet", () => {
  it("범위 밖·겹침·소수를 빼고 ⚡ 먼저, 같은 종류 안에서는 작은 번호부터", () => {
    expect(normalizeQuestionSet([17, 3, 3, 0, 24, 2.5, 11])).toEqual([3, 11, 17]);
    expect(normalizeQuestionSet([23, 21, 12, 4, 22])).toEqual([4, 21, 22, 12, 23]);
    expect(normalizeQuestionSet(null)).toEqual([]);
  });
});

describe("🎲 답", () => {
  it("저장 모양으로 바꿨다가 되돌리면 같음", () => {
    const answer = { me: "a", guess: "b" } as const;
    expect(parseChoice(serializeChoice(answer))).toEqual(answer);
  });

  it("모양이 틀린 글자는 null", () => {
    expect(parseChoice("그냥 글")).toBeNull();
    expect(parseChoice('{"me":"c","guess":"a"}')).toBeNull();
    expect(parseChoice("null")).toBeNull();
    expect(parseChoice(undefined)).toBeNull();
  });

  it("내 예상이 상대의 선택과 같으면 맞힘", () => {
    expect(isGuessRight({ me: "a", guess: "b" }, { me: "b", guess: "a" })).toBe(true);
    expect(isGuessRight({ me: "a", guess: "a" }, { me: "b", guess: "a" })).toBe(false);
    expect(isGuessRight(null, { me: "b", guess: "a" })).toBeNull();
  });
});

describe("진행 상황", () => {
  const questions = [1, 4, 8, 11, 15];
  it("답한 개수, 모두 답했는지, 다음 차례", () => {
    expect(answeredCount(questions, { 1: "x", 8: "y", 99: "z" })).toBe(2);
    expect(firstUnansweredIndex(questions, { 1: "x" })).toBe(1);
    expect(allAnswered(questions, { 1: "x" })).toBe(false);
    const all = Object.fromEntries(questions.map((n) => [n, "답"]));
    expect(allAnswered(questions, all)).toBe(true);
    expect(firstUnansweredIndex(questions, all)).toBe(questions.length);
    expect(allAnswered([], {})).toBe(false);
  });
});

describe("상대 답 수 (12.25 전, 진행 개수에서 빼서 구함)", () => {
  const base = { questionCount: 9 };
  it("전체에서 내 답·내 편지·받은 편지를 뺀 만큼", () => {
    expect(partnerAnswerCount({ ...base, doneCount: 12, myAnswerCount: 5, mySentLetter: false, receivedLetterCount: 0 })).toBe(7);
    expect(partnerAnswerCount({ ...base, doneCount: 20, myAnswerCount: 9, mySentLetter: true, receivedLetterCount: 1 })).toBe(9);
  });
  it("0보다 작거나 질문 수보다 크게 나오지 않음", () => {
    expect(partnerAnswerCount({ ...base, doneCount: 1, myAnswerCount: 3, mySentLetter: false, receivedLetterCount: 0 })).toBe(0);
    expect(partnerAnswerCount({ ...base, doneCount: 40, myAnswerCount: 0, mySentLetter: false, receivedLetterCount: 0 })).toBe(9);
  });
});
