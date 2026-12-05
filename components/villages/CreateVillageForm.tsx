"use client";

// 마을 만들기 화면의 내용입니다. (F011 마을 만들기)
//
// 12.4 사용자 결정 (X 광고 이탈 대책): 로그인한 뒤 입력 양식(이름·닉네임·종류·정원) 앞에서 떠나는 사람이 많아서,
// "카드 한 번 누르면 바로 마을"로 바꿨습니다.
//
//        誰と村を作りますか？
//    ┌───────────────────────┐
//    │ 👫 友達と          ›  │   ← 누르면 바로 마을이 생기고 마을로 이동
//    └───────────────────────┘
//    ┌───────────────────────┐
//    │ 💑 恋人と          ›  │
//    └───────────────────────┘
//    村の名前やニックネームは、あとからメニューで変えられます
//
// - 마을 이름: 「○○さんの村」 자동 (lib/villages/rules.ts autoVillageName). 나중에 메뉴에서 누구나 바꿀 수 있음
// - 닉네임: 로그인 이름(LINE·카카오·Google)을 그대로. 나중에 메뉴에서 바꿀 수 있음
// - 정원: 친구 마을은 3명으로 시작. 처음 「초대」를 누를 때 정원 창을 한 번 거치고, 메뉴 「마을 정원」에서 언제든 바꿈.
//   사람이 정원보다 많이 들어오면 데이터베이스가 자동으로 늘립니다
// - 만들면 바로 그 마을로 가서 캐릭터 꾸미기 창을 엽니다 (예전에 "만든 뒤" 화면의 버튼이 가던 곳)
//
// "만들기"는 데이터베이스의 create_village 함수가 처리합니다. 마을 저장 + 만든 사람을 첫 주민으로 + 초대 코드 만들기를 한 번에 합니다.
// 💡 브라우저에서 바로 불러도 안전한 이유: 그 함수는 "로그인한 본인"으로만 마을을 만들고, 규칙은 데이터베이스가 한 번 더 확인합니다.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Heart, LoaderCircle, Users, type LucideIcon } from "lucide-react";
import { LanguageButton } from "@/components/LanguageButton";
import { useMessages } from "@/i18n/LocaleContext";
import { loginUrl } from "@/lib/auth/next";
import { createClient } from "@/lib/supabase/client";
import { trackXConversion } from "@/lib/analytics/xPixel";
import { initialNickname, validateNickname } from "@/lib/village/nickname";
import { UI_COLORS } from "@/lib/village/theme";
import { autoVillageName, availableVillageKinds, VILLAGE_CAPACITY_MIN } from "@/lib/villages/rules";
import type { VillageKind } from "@/types/domain";
import { Sentences } from "@/components/ui/Sentences";

/** 카드마다의 아이콘과 색 */
const KIND_LOOKS: Record<VillageKind, { icon: LucideIcon; tint: string }> = {
  friends: { icon: Users, tint: "#3b6fd4" },
  couple: { icon: Heart, tint: UI_COLORS.accent },
};

/**
 * - defaultNickname: 로그인 이름 (LINE·카카오·Google). 마을 이름과 이 마을의 닉네임에 씁니다
 * - backHref: 이미 들어간 마을이 있을 때, 만들지 않고 돌아갈 마을 주소 (없으면 돌아가기 링크를 숨김, Task 017)
 */
export function CreateVillageForm({ defaultNickname = "", backHref = null }: { defaultNickname?: string; backHref?: string | null }) {
  const t = useMessages();
  const router = useRouter();
  // 만들고 있는 종류 (누른 카드에만 도는 표시를 보이고, 그동안 두 카드를 모두 잠가 마을이 두 개 생기지 않게 합니다)
  const [creating, setCreating] = useState<VillageKind | null>(null);
  const [failed, setFailed] = useState(false);

  const handleCreate = async (kind: VillageKind) => {
    if (creating) return;
    setCreating(kind);
    setFailed(false);
    const nickname = initialNickname(defaultNickname);
    const supabase = createClient();
    const { data, error } = await supabase.rpc("create_village", {
      p_name: autoVillageName(nickname, t.autoVillageName, t.autoVillageNameFallback),
      p_kind: kind,
      // 친구 마을은 3명으로 시작합니다. 커플 마을은 데이터베이스가 2명으로 고정하므로 보내지 않습니다
      ...(kind === "friends" ? { p_capacity: VILLAGE_CAPACITY_MIN } : {}),
    });
    if (error || !data) {
      // 로그인이 풀린 채로 눌렀다면 로그인 화면으로 보냅니다 (로그인 뒤 이 화면으로 돌아옴)
      if (error?.message.includes("not_signed_in")) {
        window.location.assign(loginUrl({ next: "/villages/new" }));
        return;
      }
      setFailed(true);
      setCreating(null);
      return;
    }
    // 방금 생긴 "내 주민 줄"에 닉네임을 저장합니다. 보안 규칙이 본인 줄만 고치게 하므로 마을 번호만으로 내 줄이 골라집니다.
    // 로그인 이름이 닉네임 규칙(1~10자)에 맞지 않으면 저장하지 않습니다 (로그인 이름이 보이고, 메뉴에서 정할 수 있음)
    if (validateNickname(nickname) === "ok") {
      const { error: nicknameError } = await supabase.from("residents").update({ nickname }).eq("village_id", data.id);
      if (nicknameError) console.error("닉네임 저장 실패", nicknameError);
    }
    // X 광고 관리자에 "마을 만들기 완료"를 알립니다 (광고 효과 측정용. 번호가 없으면 아무 일도 안 함)
    trackXConversion("villageCreated");
    // 💡 replace: 뒤로 가기를 눌러도 이 만들기 화면으로 돌아오지 않게 합니다 (돌아오면 마을을 또 만들 수 있어서)
    router.replace(`/village/${encodeURIComponent(data.id)}?customize=1`);
  };

  const kindNames: Record<VillageKind, string> = { friends: t.kindFriendsCard, couple: t.kindCoupleCard };
  const kindDescs: Record<VillageKind, string> = { friends: t.kindFriendsDesc, couple: t.kindCoupleDesc };

  return (
    <div
      className="flex w-full max-w-sm flex-col gap-3 rounded-[28px] p-5 shadow-[0_12px_48px_rgba(20,26,54,0.14)]"
      style={{ backgroundColor: "#ffffff", color: UI_COLORS.navy }}
    >
      {/* 언어 고르기 (12.1 사용자 요청): 세 개 언어라 제목 옆에 두면 제목이 여러 줄로 깨져서, 제목 위 오른쪽에 따로 둡니다 */}
      <div className="flex justify-end">
        <LanguageButton tone="light" />
      </div>
      <h1 className="-mt-1 px-1 text-xl font-bold tracking-tight">{t.createVillageQuestion}</h1>

      {/* 종류 카드: 누르면 바로 만듭니다 (커플 선택지가 꺼져 있으면 친구 카드 하나만) */}
      <div className="flex flex-col gap-2.5">
        {availableVillageKinds().map((kind) => {
          const { icon: Icon, tint } = KIND_LOOKS[kind];
          const busy = creating === kind;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => void handleCreate(kind)}
              disabled={creating !== null}
              aria-busy={busy}
              className="flex min-h-20 items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left transition active:scale-[0.98] disabled:opacity-60"
              style={{ backgroundColor: UI_COLORS.surface }}
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: `${tint}1a`, color: tint }}>
                <Icon className="size-6" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[17px] font-bold">{kindNames[kind]}</span>
                {/* 💡 break-keep: 한국어는 낱말 중간에서 줄이 바뀌지 않게 (일본어는 띄어쓰기가 없어 한국어 화면에만) */}
                <span className="text-pretty text-xs leading-relaxed [&:lang(ko)]:break-keep" style={{ color: UI_COLORS.muted }}>
                  <Sentences text={busy ? t.creatingVillage : kindDescs[kind]} />
                </span>
              </span>
              {busy ? (
                <LoaderCircle className="size-5 shrink-0 animate-spin" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
              ) : (
                <ChevronRight className="size-5 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      <p className="text-pretty text-center text-xs [&:lang(ko)]:break-keep" style={{ color: UI_COLORS.muted }}>
        {t.createVillageLaterHint}
      </p>

      {/* 저장 실패 안내 (화면 읽기 도구가 바로 읽어 주도록 role="alert") */}
      {failed && (
        <p role="alert" className="text-center text-xs font-semibold" style={{ color: UI_COLORS.accent }}>
          <Sentences text={t.createVillageFailed} />
        </p>
      )}
      {/* 이미 마을이 있는 사람: 만들지 않고 원래 마을로 돌아가기 (마을 목록에서 들어온 경우, Task 017) */}
      {backHref && (
        <Link href={backHref} className="-my-1 flex min-h-11 items-center justify-center text-sm font-semibold" style={{ color: UI_COLORS.muted }}>
          {t.villageBack}
        </Link>
      )}
    </div>
  );
}
