import { describe, expect, it } from "vitest";
import { splitSentences } from "./sentences";

const texts = (s: string) => splitSentences(s).map((p) => p.text);

describe("splitSentences", () => {
  it("일본어: 。 뒤에서 나눕니다", () => {
    expect(texts("まだ手紙を送っていません。友達の家のポストに、最初の1通を入れてみませんか？")).toEqual([
      "まだ手紙を送っていません。",
      "友達の家のポストに、最初の1通を入れてみませんか？",
    ]);
  });

  it("일본어: 맨 끝의 。에서는 나누지 않습니다", () => {
    expect(texts("定員は後から減らせません。それより多く入った場合は、定員が自動で増えます。")).toEqual([
      "定員は後から減らせません。",
      "それより多く入った場合は、定員が自動で増えます。",
    ]);
  });

  it("일본어: 말마디 표시(폭 0 칸)는 앞 문장에 붙여 둡니다", () => {
    expect(texts("保存に​失敗しました。​もう一度​お試しください")).toEqual([
      "保存に​失敗しました。​",
      "もう一度​お試しください",
    ]);
  });

  it("한국어: 마침표 뒤 띄어쓰기에서 나누고 띄어쓰기는 간격으로 남깁니다", () => {
    expect(splitSentences("저장하지 못했어요. 다시 시도해 주세요")).toEqual([
      { gap: "", text: "저장하지 못했어요." },
      { gap: " ", text: "다시 시도해 주세요" },
    ]);
  });

  it("영어: ? ! 뒤에서도 나눕니다", () => {
    expect(texts("Not sure? 3 is fine. You can change it later")).toEqual([
      "Not sure?",
      "3 is fine.",
      "You can change it later",
    ]);
  });

  it("문장이 하나면 그대로", () => {
    expect(texts("이용 방법")).toEqual(["이용 방법"]);
    expect(texts("50·80·100%")).toEqual(["50·80·100%"]);
  });
});
