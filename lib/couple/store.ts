// 커플 질문지의 답을 데이터베이스에 저장하는 곳입니다. 브라우저에서 부릅니다. (로드맵 Task 018)
//
// 💡 편지(lib/letters/store.ts)와 같은 방식입니다. 화면은 "부탁"만 하고, 규칙은 데이터베이스가 지킵니다.
//    - 내 이름으로, 내가 사는 커플 마을에만, 12.25 전까지만 (보안 규칙 RLS)
//    - 이 마을에 뽑힌 질문에만 (트리거 → not_in_question_set)
//    - 상대의 답은 12.25 전에는 데이터베이스가 아예 내려주지 않습니다

import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

/**
 * 실패 이유
 * - closed: 12.25가 지나 더 답할 수 없음
 * - not_in_question_set: 이 마을에 뽑히지 않은 질문
 * - failed: 그 밖의 실패 (통신 문제 등)
 */
export type AnswerError = "closed" | "not_in_question_set" | "failed";

export type AnswerResult = { ok: true } | { ok: false; reason: AnswerError };

/** 데이터베이스 오류를 화면이 안내할 이유로 바꿉니다 (42501 = 보안 규칙이 거절 → 잠금 시각이 지남) */
export function parseAnswerError(error: { code?: string | null; message?: string | null } | null | undefined): AnswerError {
  const code = error?.code ?? "";
  const message = error?.message ?? "";
  if (message.includes("closed") || code === "42501") return "closed";
  if (message.includes("not_in_question_set")) return "not_in_question_set";
  return "failed";
}

/**
 * 답 하나를 저장합니다. 처음 답하면 새로 넣고, 이미 답했으면 내용만 고칩니다.
 * 💡 "있으면 고치고 없으면 넣기(upsert)"를 한 번에 하지 않는 이유:
 *    답을 고칠 때 바꿀 수 있는 칸은 내용(content)뿐이라서, 다른 칸까지 다시 쓰는 upsert는 보안 규칙에 막힙니다.
 */
export async function saveAnswer(input: {
  villageId: string;
  authorId: string;
  questionNo: number;
  content: string;
  /** 이미 저장된 답이 있는지 */
  existing: boolean;
}): Promise<AnswerResult> {
  const supabase = createClient();
  if (input.existing) {
    const { data, error } = await supabase
      .from("couple_answers")
      .update({ content: input.content })
      .eq("village_id", input.villageId)
      .eq("author_id", input.authorId)
      .eq("question_no", input.questionNo)
      .select("id");
    if (error) return { ok: false, reason: parseAnswerError(error) };
    // 고쳐진 줄이 없으면: 잠금 시각이 지나 보안 규칙이 조용히 막은 것입니다
    return data.length === 1 ? { ok: true } : { ok: false, reason: "closed" };
  }
  // 💡 잠금 시각(unlock_at) 같은 칸은 데이터베이스가 채웁니다. 자동으로 만든 타입은 그 칸을 "꼭 넣어야 하는 칸"으로 봐서 타입만 맞춰 줍니다
  const row = {
    village_id: input.villageId,
    author_id: input.authorId,
    question_no: input.questionNo,
    content: input.content,
  } as Database["public"]["Tables"]["couple_answers"]["Insert"];
  const { error } = await supabase.from("couple_answers").insert(row);
  if (!error) return { ok: true };
  // 다른 기기에서 먼저 답한 경우(같은 질문 두 번 넣기 = 23505): 내용 고치기로 다시 시도합니다
  if (error.code === "23505") return saveAnswer({ ...input, existing: true });
  return { ok: false, reason: parseAnswerError(error) };
}
