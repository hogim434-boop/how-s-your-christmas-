// 화면이 쓰는 "마을 정보"의 모양과, 데이터베이스에서 읽은 줄을 그 모양으로 바꾸는 순수 함수입니다. (로드맵 Task 008)
//
// 💡 왜 모양을 따로 정하나요?
//    데이터베이스의 표는 "마을 표", "주민 표", "사용자 표"로 나뉘어 있고 칸 이름도 snake_case(invite_code)입니다.
//    화면은 "이 마을에 누가 사는지"를 한 덩어리로 받는 편이 쓰기 쉽습니다. 그래서 여기서 한 번 바꿔 줍니다.
//    연습용 가짜 마을(lib/dummy/village.ts)도 같은 모양을 돌려주므로, 화면은 진짜인지 가짜인지 몰라도 됩니다.

import { clampGuestLevel, type GuestLevels } from "@/lib/guest/levels";
import type { CharacterParts, VillageKind } from "@/types/domain";
import { DEFAULT_NAME } from "@/lib/auth/name";
import { parseCharacterParts } from "@/lib/character/parts";
import { computeDecorLevel, requiredCount } from "@/lib/decor/progress";
import { toDesigns, type OrnamentDesigns, type OrnamentRow } from "@/lib/decor/treeOrnaments";
import { normalizeQuestionSet, type AnswerMap } from "@/lib/couple/questions";
import { toPaperKey } from "@/lib/letters/papers";
import { toSentLetter, type ReceivedLetter, type SentLetter, type SentLetterRowData } from "@/lib/letters/types";

/** 주민 한 명 (집 한 채) */
export type VillageResident = {
  /** 사용자 번호(users.id). 편지의 보낸 사람·받는 사람도 이 번호를 씁니다 */
  id: string;
  name: string;
  /** 지금 화면을 보는 사람인지 */
  isMe: boolean;
  /** 저장해 둔 캐릭터 꾸미기 값. 아직 꾸민 적이 없으면 null */
  characterParts: CharacterParts | null;
};

/** 커플 마을의 질문지 정보 (Task 018) */
export type CoupleData = {
  /** 이 마을에 뽑힌 질문 번호 9개 (작은 번호부터) */
  questions: number[];
  /** 내 답 (질문 번호 → 내용) */
  myAnswers: AnswerMap;
  /** 상대의 답. 12.25 전에는 데이터베이스가 내려주지 않아 null */
  partnerAnswers: AnswerMap | null;
};

/** 마을 화면을 그리는 데 필요한 정보 한 덩어리 */
export type VillageData = {
  id: string;
  name: string;
  kind: VillageKind;
  /** 초대 링크에 들어가는 값 */
  inviteCode: string;
  /** 입주한 순서대로 (집이 놓이는 순서) */
  residents: VillageResident[];
  /** 정원(목표 인원). 진행률의 기준 인원 = 정원과 주민 수 중 큰 쪽 (lib/decor/progress.ts) */
  capacity: number;
  /** 내가 이 마을을 만든 사람인지. 정원을 바꿀 수 있는지 정할 때 씁니다 (진짜 권한 검사는 데이터베이스 함수가 다시 함) */
  isCreator: boolean;
  /** 장식 단계 (0~10). 처음 읽었을 때의 값이고, 화면은 편지를 쓸 때마다 doneCount로 다시 계산합니다 */
  level: number;
  /** 마을에서 지금까지 한 일의 개수 (삭제되지 않은 편지 수 등). 진행률(%)의 분자 */
  doneCount: number;
  /** 편지 보내기가 끝났는지 (잠금 시각 12.25가 지났는지 — 데이터베이스 기준) */
  lettersClosed: boolean;
  /** 내가 이 마을에서 보낸 편지 */
  sentLetters: SentLetter[];
  /** 내가 받은 편지. 잠금 시각 전에는 "몇 통인지"만 알 수 있어 보낸 사람·내용이 null입니다 */
  receivedLetters: ReceivedLetter[];
  /** 주민들이 바꾼 트리 장식의 디자인 (자리 번호 → 종류·색). 바꾸지 않은 자리는 들어 있지 않습니다 */
  ornamentDesigns: OrnamentDesigns;
  /** 커플 마을의 질문지. 친구 마을이면 null */
  couple: CoupleData | null;
  /** 마을 밖 편지로 바뀐 주민별 집 단계 { 사용자 번호: 1~5 }. 0단계 주민은 들어 있지 않음 (안 B, 12.3) */
  guestLevels: GuestLevels;
  /** 연습용 가짜 마을이면 true (데이터베이스에 저장하지 않음) */
  isDemo: boolean;
};

/** 데이터베이스에서 읽어 온 그대로의 값들 */
export type VillageRows = {
  /** created_by: 만든 사람. 연습용 마을처럼 없으면 "내가 만든 마을 아님"으로 봅니다 */
  village: { id: string; name: string; kind: string; invite_code: string; capacity: number; couple_questions?: number[] | null; created_by?: string };
  residents: { user_id: string; character_parts: unknown; joined_at: string }[];
  /** 사용자 번호 → 이름 */
  names: Record<string, string | undefined>;
  /** 진행률 계산용 숫자: 지금까지 한 일의 개수 (편지 수 등) */
  doneCount: number;
  /** 지금 화면을 보는 사람의 사용자 번호 */
  userId: string;
  /** 편지 보내기가 끝났는지 */
  lettersClosed: boolean;
  /** 내가 보낸 편지 줄들 */
  sentLetters: SentLetterRowData[];
  /**
   * 내가 받은 편지 줄들.
   * 잠금 시각 전에는 데이터베이스가 번호만 돌려줍니다(보낸 사람·내용 칸이 아예 없음).
   */
  receivedLetters: { id: string; sender_id?: string; content?: string; paper?: string; opened_at?: string | null }[];
  /** 주민들이 바꾼 트리 장식 디자인 (village_ornaments 함수의 결과). 읽지 못했으면 빈 목록 */
  ornaments: OrnamentRow[];
  /** 주민별 집 단계 (guest_house_levels 함수의 결과). 읽지 못했으면 빈 목록 */
  guestLevels?: { user_id: string; level: number }[];
  /** 커플 마을의 질문지 답 (12.25 전에는 내 답만, 지난 뒤에는 둘 다). 친구 마을이면 없음 */
  coupleAnswers?: { author_id: string; question_no: number; content: string }[];
};

/**
 * 사용자 번호 → 이 마을에서 보일 이름.
 * 이 마을에서 정한 닉네임이 있으면 그것을, 없으면 로그인 닉네임을 씁니다.
 */
export function mergeNames(
  users: { id: string; name: string }[],
  residents: { user_id: string; nickname: string | null }[],
): Record<string, string> {
  const names = Object.fromEntries(users.map((u) => [u.id, u.name]));
  for (const r of residents) {
    const nickname = r.nickname?.trim();
    if (nickname) names[r.user_id] = nickname;
  }
  return names;
}

/** 데이터베이스의 줄들을 화면용 마을 정보로 바꿉니다 */
export function toVillageData(rows: VillageRows): VillageData {
  const { village, residents, names, doneCount, userId } = rows;
  const kind: VillageKind = village.kind === "couple" ? "couple" : "friends";
  // 입주한 순서대로 줄 세웁니다. 시각이 같으면 사용자 번호 순서로 (새로고침해도 집 자리가 바뀌지 않게)
  const ordered = [...residents].sort(
    (a, b) => a.joined_at.localeCompare(b.joined_at) || a.user_id.localeCompare(b.user_id),
  );
  return {
    id: village.id,
    name: village.name,
    kind,
    inviteCode: village.invite_code,
    residents: ordered.map((r) => ({
      id: r.user_id,
      name: names[r.user_id]?.trim() || DEFAULT_NAME,
      isMe: r.user_id === userId,
      // 저장된 값이 없으면 null, 있으면 "목록에 있는 모양인지" 확인한 값
      characterParts: r.character_parts == null ? null : parseCharacterParts(r.character_parts),
    })),
    capacity: village.capacity,
    isCreator: village.created_by === userId,
    // 장식 단계는 저장해 두지 않고, 읽을 때마다 "정원과 지금 주민 수 중 큰 쪽"으로 다시 계산합니다
    // (정원보다 많은 친구가 들어오면 써야 할 편지가 늘어 단계가 내려갈 수 있음 — PRD 핵심 규칙)
    level: computeDecorLevel(doneCount, requiredCount(kind, ordered.length, village.capacity)),
    doneCount,
    lettersClosed: rows.lettersClosed,
    sentLetters: rows.sentLetters.map(toSentLetter),
    receivedLetters: rows.receivedLetters.map((l) => ({
      id: l.id,
      // 보낸 사람이 마을을 떠났더라도 편지는 남으므로, 이름을 못 찾으면 기본 이름을 씁니다
      senderName: l.sender_id === undefined ? null : names[l.sender_id]?.trim() || DEFAULT_NAME,
      content: l.content ?? null,
      paper: l.paper === undefined ? null : toPaperKey(l.paper),
      // 처음 연 시각. 잠긴 편지에는 이 칸이 아예 오지 않습니다
      openedAt: l.opened_at ?? null,
    })),
    ornamentDesigns: toDesigns(rows.ornaments),
    couple: kind === "couple" ? toCoupleData(village.couple_questions, rows.coupleAnswers ?? [], userId, rows.lettersClosed) : null,
    guestLevels: Object.fromEntries((rows.guestLevels ?? []).map((r) => [r.user_id, clampGuestLevel(r.level)])),
    isDemo: false,
  };
}

/**
 * 커플 마을의 질문지 정보를 만듭니다.
 * 12.25 전에는 상대 답이 오지 않으므로 partnerAnswers = null, 지난 뒤에는 상대 답(없으면 빈 묶음)
 */
export function toCoupleData(
  questions: readonly unknown[] | null | undefined,
  answers: readonly { author_id: string; question_no: number; content: string }[],
  userId: string,
  unlocked: boolean,
): CoupleData {
  const myAnswers: AnswerMap = {};
  const partnerAnswers: AnswerMap = {};
  for (const a of answers) {
    if (a.author_id === userId) myAnswers[a.question_no] = a.content;
    else partnerAnswers[a.question_no] = a.content;
  }
  return { questions: normalizeQuestionSet(questions), myAnswers, partnerAnswers: unlocked ? partnerAnswers : null };
}
