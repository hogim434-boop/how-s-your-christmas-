// 손바닥끼리 맞댄 두 손 아이콘 (Task 030): 빨간 소매 손(오른쪽을 봄) + 초록 소매 손(왼쪽을 봄)
// 요청 카드의 버튼과 하이파이브 완료 카드에서 함께 씁니다.

interface PalmHandsProps {
  /** 손 하나의 크기(px). 두 번째 손은 3분의 1쯤 겹쳐 손바닥이 닿아 보이게 합니다 */
  size: number;
}

export function PalmHands({ size }: PalmHandsProps) {
  return (
    <span className="flex shrink-0 items-center" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/emotes/rightwards-pushing-hand.svg" alt="" width={size} height={size} className="select-none" draggable={false} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/emotes/leftwards-pushing-hand.svg"
        alt=""
        width={size}
        height={size}
        className="select-none"
        style={{ marginLeft: -Math.round(size * 0.33) }}
        draggable={false}
      />
    </span>
  );
}
