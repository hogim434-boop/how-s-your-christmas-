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
}

export function VillageKindCards({ onPick, busyKind = null }: VillageKindCardsProps) {
  const t = useMessages();
  const kindNames: Record<VillageKind, string> = { friends: t.kindFriendsCard, couple: t.kindCoupleCard };
  const kindDescs: Record<VillageKind, string> = { friends: t.kindFriendsDesc, couple: t.kindCoupleDesc };
  const kinds = availableVillageKinds();

  return (
    // 두 장이면 나란히, 커플 선택지가 꺼져 있으면 친구 카드 하나만 가운데에
    <div className={kinds.length > 1 ? "grid grid-cols-2 gap-3" : "mx-auto grid w-1/2 grid-cols-1"}>
      {kinds.map((kind) => {
        const busy = busyKind === kind;
        return (
          <button
            key={kind}
            type="button"
            onClick={() => onPick(kind)}
            disabled={busyKind !== null}
            aria-busy={busy}
            className="flex flex-col overflow-hidden rounded-[22px] bg-white text-left transition active:scale-[0.97] disabled:opacity-60"
            style={{ color: UI_COLORS.navy }}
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
