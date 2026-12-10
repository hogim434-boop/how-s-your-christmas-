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
// ⚠️ 이름을 더하거나 빼면 데이터베이스의 허용 목록도 함께 고칩니다
//    (무료: supabase/migrations/…_22_letter_paper_knit.sql, 유료: …_40_premium_papers.sql)
//
// 12.9 유료 편지지 20종 추가: 150엔(한국 1,500원, 12.9 결정)에 한 번 사면 이번 시즌 내내 마음껏 씁니다.
//  - 생김새·이펙트는 components/letters/premium/ 에 있습니다
//  - 산 사람만 보낼 수 있는지는 데이터베이스가 확인합니다 (안 샀으면 paper_locked로 거절)
//  - 마을 밖 편지(로그인하지 않은 손님)는 무료 5종만 씁니다

/** 무료 편지지 이름 목록. 이 순서대로 고르기 버튼이 놓입니다 (리스·보태니컬·니트·가랜드·타탄 순) */
export const PAPER_KEYS = ["tree", "plain", "knit", "snow", "candy"] as const;

export type FreePaperKey = (typeof PAPER_KEYS)[number];

/**
 * 유료 편지지 20종. 이 순서대로 고르기 화면에 놓입니다
 * 💡 눈에 띄는 것(누르면 반응하는 오르골·스노우볼, 산타 썰매)을 맨 앞에 둡니다 (12.9 조사: "가장 강한 상품을 첫 자리에")
 */
export const PREMIUM_PAPER_KEYS = [
  "musicbox", "snowglobe", "santa", "presents", "bells",
  "fireplace", "wreath", "lights", "auroraforest", "snowman",
  "reindeer", "gingerbread", "candycane", "ornaments", "poinsettia",
  "cocoa", "polarbear", "crystal", "candles", "penguin",
] as const;

export type PremiumPaperKey = (typeof PREMIUM_PAPER_KEYS)[number];

/**
 * 안 산 사람에게도 그대로 보여 주는 유료 편지지 3종 (12.10 사용자 요청)
 * 나머지 17종은 실루엣(그림자)만 보이고 고를 수 없습니다. 사면 20종 모두 보입니다
 */
export const PREVIEW_PREMIUM_KEYS: readonly PremiumPaperKey[] = ["musicbox", "snowglobe", "santa"];

/** 모든 편지지 (무료 + 유료) */
export type PaperKey = FreePaperKey | PremiumPaperKey;

/** 고르지 않았을 때의 편지지 (보태니컬) */
export const DEFAULT_PAPER: FreePaperKey = "plain";

/** 유료 편지지인지 */
export function isPremiumPaper(key: PaperKey): key is PremiumPaperKey {
  return (PREMIUM_PAPER_KEYS as readonly string[]).includes(key);
}

/** 저장된 값이 올바른 편지지 이름인지 확인합니다. 모르는 값이면 기본 편지지로 바꿉니다 */
export function toPaperKey(value: unknown): PaperKey {
  if ((PAPER_KEYS as readonly unknown[]).includes(value)) return value as FreePaperKey;
  if ((PREMIUM_PAPER_KEYS as readonly unknown[]).includes(value)) return value as PremiumPaperKey;
  return DEFAULT_PAPER;
}
