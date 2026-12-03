// 마을 목록의 "옆으로 넘기는 카드"에서 쓰는 계산입니다. (F017 마을 목록 — 12.2 D안: 넘겨 보는 카드)
//
// 💡 화면 코드와 떼어 두면 브라우저 없이도 테스트(vitest)로 맞는지 확인할 수 있습니다.

/**
 * 가로 스크롤 위치로 "지금 가운데에 있는 카드 번호(0부터)"를 구합니다.
 * 카드 한 장이 지나갈 때마다 스크롤 위치가 slideWidth(카드 너비 + 카드 사이 간격)만큼 늘어난다고 봅니다.
 * 반 장 넘게 넘어가면 다음 카드로 칩니다(반올림).
 * @param scrollLeft 가로 스크롤 위치(px)
 * @param slideWidth 카드 한 장이 차지하는 너비(px, 간격 포함)
 * @param count 카드 수
 */
export function slideIndexFromScroll(scrollLeft: number, slideWidth: number, count: number): number {
  // 카드가 없거나 너비를 아직 모르면(화면이 그려지기 전) 첫 카드로 봅니다
  if (count <= 0 || !(slideWidth > 0) || !Number.isFinite(scrollLeft)) return 0;
  const index = Math.round(scrollLeft / slideWidth);
  // 아이폰은 끝에서 더 당기면 스크롤 위치가 잠깐 음수나 끝 너머가 되므로, 0 ~ 마지막 번호 안으로 묶습니다
  return Math.min(count - 1, Math.max(0, index));
}
