// 캐릭터를 따라다니는 펫 (12.10)
// 모델은 scripts/blender/make_pets.py가 만든 public/models/handmade/pets.glb 하나에 다섯 종류가 들어 있습니다.
// 꾸미기 값(CharacterParts)의 pet 칸에 아래 이름 중 하나가 있으면 그 펫이 캐릭터 뒤를 따라다닙니다. 없으면 펫 없음.

/** 펫 종류. 모델 파일 안의 덩어리 이름은 "pet_" + 이 이름입니다 (예: pet_dog) */
export const PET_KEYS = ["dog", "cat", "rabbit", "penguin", "reindeer"] as const;
export type PetKey = (typeof PET_KEYS)[number];

/** 펫 모델 파일 */
export const PET_MODEL_URL = "/models/handmade/pets.glb";

/** 올바른 펫 이름인지 (저장된 값·주소의 값을 믿기 전에 확인합니다) */
export function isPetKey(value: unknown): value is PetKey {
  return PET_KEYS.some((key) => key === value);
}

/**
 * 누구나 무료로 데리고 다니는 펫 (12.10 결정: 강아지).
 * 나머지는 "펫 세트"(purchases.product = 'pet_pack')를 산 사람만 씁니다.
 * ⚠️ 데이터베이스 규칙(마이그레이션 41 private.check_pet)에도 같은 목록이 있습니다. 바꿀 때 함께 고칩니다
 */
export const FREE_PET_KEYS: readonly PetKey[] = ["dog"];

/** 펫 세트를 사야 쓰는 펫인지 */
export function isPremiumPet(pet: PetKey): boolean {
  return !FREE_PET_KEYS.includes(pet);
}

/**
 * 펫 세트 판매를 시작했는지 (12.11 결정: 우선 강아지만, 나머지 4종은 꾸미기 화면에 「Coming soon」으로 보여 줍니다).
 * 판매를 시작할 때 true로 바꾸고, 꾸미기 화면에서 산 사람만 고를 수 있게 이어 붙입니다 (lib/character/petPurchase.ts)
 */
export const PET_PACK_ON_SALE = false;

/** 꾸미기 화면에서 아직 고를 수 없는(Coming soon) 펫인지 */
export function isPetComingSoon(pet: PetKey): boolean {
  return !PET_PACK_ON_SALE && isPremiumPet(pet);
}

/** 꾸미기 창·마을에서 펫을 그릴 크기 배율 (캐릭터와 같은 배율에 곱합니다). 12.10 "조금 더 크게" 요청으로 1 → 1.25 (키가 캐릭터의 약 60%) */
export const PET_SIZE = 1.25;
