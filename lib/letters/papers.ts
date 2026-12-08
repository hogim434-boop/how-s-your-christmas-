// 편지지 종류입니다. (11.26 사용자 요청: 편지 쓰기 창에서 편지지를 고를 수 있게)
// 편지마다 "어떤 편지지에 썼는지"를 이 이름(키)으로 저장하고, 받는 사람도 같은 편지지로 봅니다.
// 실제 무늬·색은 화면 쪽 파일(components/letters/paperLook.ts, PaperDecor.tsx)에 있습니다.
// 대부분 코드로 그리고, 리스·가랜드 두 가지만 옛날 그림(CC0, public/letters/)을 얹습니다.
//
// 이미 보낸 편지가 데이터베이스에 옛 이름으로 저장되어 있어서, 디자인을 바꿀 때 옛 이름은 그대로 두고 생김새만 바꿉니다.
// (이름까지 바꾸면 저장된 편지를 모두 고쳐 써야 하고, 배포 순서가 어긋나면 편지 보내기가 실패할 수 있습니다)
// 그래서 예전에 그 이름으로 쓴 편지도 새 디자인으로 보입니다.
//    tree  → 리본 리스 (크림색 종이 + 1906년 리본 리스 그림 + 빨간 두 줄 테두리)  ← 12.8 미드나잇 골드에서 교체
//    plain → C. 보태니컬 (흰 종이 + 호랑가시나무 선 그림)
//    knit  → E. 노르딕 니트 (위아래 뜨개 무늬 띠)
//    snow  → 호랑가시 가랜드 (크림색 종이 + 위쪽 호랑가시 장식 줄 그림)  ← 12.8 겨울 오로라에서 교체
//    candy → G. 타탄 & 크래프트 (체크무늬 테두리 + 갈색 종이)
// ⚠️ 이름을 더하거나 빼면 데이터베이스의 허용 목록도 함께 고칩니다 (supabase/migrations/…_22_letter_paper_knit.sql)

/** 편지지 이름 목록. 이 순서대로 고르기 버튼이 놓입니다 (리스·보태니컬·니트·가랜드·타탄 순) */
export const PAPER_KEYS = ["tree", "plain", "knit", "snow", "candy"] as const;

export type PaperKey = (typeof PAPER_KEYS)[number];

/** 고르지 않았을 때의 편지지 (보태니컬) */
export const DEFAULT_PAPER: PaperKey = "plain";

/** 저장된 값이 올바른 편지지 이름인지 확인합니다. 모르는 값이면 기본 편지지로 바꿉니다 */
export function toPaperKey(value: unknown): PaperKey {
  return PAPER_KEYS.includes(value as PaperKey) ? (value as PaperKey) : DEFAULT_PAPER;
}
