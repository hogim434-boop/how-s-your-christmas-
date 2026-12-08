"use client";

// 「友達と」「恋人と」 그림 카드 두 장입니다. (12.5 시안 C2, 12.7 따로 뺌)
// 쓰는 곳: 마을 만들기 화면(로그인 뒤, CreateVillageForm) · 로그인 전 만들기 첫 단계(StartFlow)

import { LoaderCircle } from "lucide-react";
import { useMessages } from "@/i18n/LocaleContext";
import { UI_COLORS } from "@/lib/village/theme";
import { availableVillageKinds } from "@/lib/villages/rules";
import type { VillageKind } from "@/types/domain";
import { VillageKindArt } from "@/components/villages/VillageKindArt";

interface VillageKindCardsProps {
  /** 카드를 눌렀을 때 */
  onPick: (kind: VillageKind) => void;
  /** 만드는 중인 종류 (그 카드에 도는 표시 + 「만드는 중」). 이 값이 있으면 두 카드를 모두 잠급니다 */
  busyKind?: VillageKind | null;
  /** 방금 고른 종류 (12.8, StartFlow): 그 카드는 금빛 테두리와 함께 살짝 커지고, 다른 카드는 흐려집니다 */
  selected?: VillageKind | null;
  /** 카드가 차례로 떠오르며 나타나게 할지 (12.8, StartFlow) */
  stagger?: boolean;
}

export function VillageKindCards({ onPick, busyKind = null, selected = null, stagger = false }: VillageKindCardsProps) {
  const t = useMessages();
  const kindNames: Record<VillageKind, string> = { friends: t.kindFriendsCard, couple: t.kindCoupleCard };
  const kindDescs: Record<VillageKind, string> = { friends: t.kindFriendsDesc, couple: t.kindCoupleDesc };
  const kinds = availableVillageKinds();

  return (
    // 두 장이면 나란히, 커플 선택지가 꺼져 있으면 친구 카드 하나만 가운데에
    <div className={kinds.length > 1 ? "grid grid-cols-2 gap-3" : "mx-auto grid w-1/2 grid-cols-1"}>
      {kinds.map((kind, index) => {
        const busy = busyKind === kind;
        // 고른 카드 / 고르지 않은 카드 (아무것도 안 골랐으면 둘 다 보통 모양)
        const picked = selected === kind;
        const dimmed = selected !== null && !picked;
        return (
          <button
            key={kind}
            type="button"
            onClick={() => onPick(kind)}
            disabled={busyKind !== null || selected !== null}
            aria-busy={busy}
            aria-pressed={picked || undefined}
            className={
              "flex flex-col overflow-hidden rounded-[22px] bg-white text-left transition duration-200 ease-out active:scale-[0.97] " +
              // 고른 카드: 살짝 커지며 금빛 테두리 / 다른 카드: 흐려지며 살짝 작아짐 / 만드는 중: 둘 다 흐리게
              (picked ? "scale-[1.04] ring-[3px] ring-[#f0d9a4] shadow-[0_0_32px_rgba(240,217,164,0.45)] " : "") +
              (dimmed ? "scale-[0.96] opacity-40 " : "") +
              (busyKind !== null ? "opacity-60 " : "") +
              // 차례로 떠오르기: 제목 다음에 첫 카드, 그다음 둘째 카드 (0.08초 간격)
              (stagger ? "motion-safe:animate-[start-rise_450ms_cubic-bezier(0.2,0.8,0.2,1)_backwards]" : "")
            }
            style={{ color: UI_COLORS.navy, animationDelay: stagger ? `${80 + index * 80}ms` : undefined }}
          >
            <span className="block h-[150px] w-full">
              <VillageKindArt kind={kind} />
            </span>
            <span className="flex flex-col gap-1 px-4 pb-4 pt-3">
              {/* leading-snug: 영어 「With your partner」처럼 두 줄로 넘어갈 때 줄 사이가 벌어지지 않게 */}
              <span className="text-lg font-bold leading-snug">{kindNames[kind]}</span>
              {/* 만드는 중에는 설명 자리에 도는 표시 + 「만드는 중」 */}
              <span className="flex items-center gap-1.5 text-xs leading-normal [&:lang(ko)]:break-keep" style={{ color: UI_COLORS.muted }}>
                {busy && <LoaderCircle className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />}
                {busy ? t.creatingVillage : kindDescs[kind]}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
