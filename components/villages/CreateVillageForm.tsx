"use client";

// 마을 만들기 화면의 내용입니다. (F011 마을 만들기)
//
// 12.4 사용자 결정 (X 광고 이탈 대책): 로그인한 뒤 입력 양식(이름·닉네임·종류·정원) 앞에서 떠나는 사람이 많아서,
// "카드 한 번 누르면 바로 마을"로 바꿨습니다.
//
// 12.5 사용자 결정: 시안 C2 「밤 마을 가로 배치」로 바꿨습니다. 밤하늘 배경 위에 그림 카드 두 장을 나란히 둡니다.
//
//              誰と
//          村を作りますか？
//    ┌──────────┐ ┌──────────┐
//    │ 🎄 집 4채 │ │ ♥ 집 2채  │   ← 그림 (components/villages/VillageKindArt.tsx)
//    │ 友達と    │ │ 恋人と    │   ← 누르면 바로 마을이 생기고 마을로 이동
//    │ 皆で…     │ │ 二人で…   │
//    └──────────┘ └──────────┘
//
// - 마을 이름: 「○○さんの村」 자동 (lib/villages/rules.ts autoVillageName). 나중에 메뉴에서 누구나 바꿀 수 있음
// - 닉네임: 로그인 이름(LINE·카카오·Google)을 그대로. 나중에 메뉴에서 바꿀 수 있음
// - 정원: 친구 마을은 3명으로 시작. 처음 「초대」를 누를 때 정원 창을 한 번 거치고, 메뉴 「마을 정원」에서 언제든 바꿈.
//   사람이 정원보다 많이 들어오면 데이터베이스가 자동으로 늘립니다
// - (12.5) 카드 아래 「이름·닉네임은 나중에 바꿀 수 있어요」 안내는 설명을 줄이려고 뺐습니다
// - 만들면 바로 그 마을로 가서 캐릭터 꾸미기 창을 엽니다 (예전에 "만든 뒤" 화면의 버튼이 가던 곳)
//
// "만들기"는 데이터베이스의 create_village 함수가 처리합니다. 마을 저장 + 만든 사람을 첫 주민으로 + 초대 코드 만들기를 한 번에 합니다.
// 💡 브라우저에서 바로 불러도 안전한 이유: 그 함수는 "로그인한 본인"으로만 마을을 만들고, 규칙은 데이터베이스가 한 번 더 확인합니다.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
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
import { VillageKindArt } from "@/components/villages/VillageKindArt";

/**
 * - defaultNickname: 로그인 이름 (LINE·카카오·Google). 마을 이름과 이 마을의 닉네임에 씁니다
 * - backHref: 이미 들어간 마을이 있을 때, 만들지 않고 돌아갈 마을 주소 (없으면 돌아가기 링크를 숨김, Task 017)
 */
/**
 * - demo: 개발용 연습 화면(/dev/create-demo, 홍보 영상 촬영)에서만 true. 카드를 눌러도 데이터베이스에 가지 않고 「만드는 중」 모습만 보여 줍니다
 */
export function CreateVillageForm({
  defaultNickname = "",
  backHref = null,
  demo = false,
}: {
  defaultNickname?: string;
  backHref?: string | null;
  demo?: boolean;
}) {
  const t = useMessages();
  const router = useRouter();
  // 만들고 있는 종류 (누른 카드에만 도는 표시를 보이고, 그동안 두 카드를 모두 잠가 마을이 두 개 생기지 않게 합니다)
  const [creating, setCreating] = useState<VillageKind | null>(null);
  const [failed, setFailed] = useState(false);

  const handleCreate = async (kind: VillageKind) => {
    if (creating) return;
    setCreating(kind);
    setFailed(false);
    if (demo) return;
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

  const kinds = availableVillageKinds();

  return (
    <div className="flex w-full max-w-sm flex-col gap-7 px-2 py-3 text-white">
      {/* 언어 고르기: 밤하늘 위 모양(dark) */}
      <div className="flex justify-end">
        <LanguageButton tone="dark" />
      </div>
      {/* 💡 whitespace-pre-line: 문구 속 줄바꿈(\n)을 화면에서도 줄바꿈으로 보여 줍니다 (일본어·한국어는 두 줄, 영어는 한 줄) */}
      <h1 className="whitespace-pre-line text-center text-[26px] font-bold leading-snug tracking-tight">{t.createVillageQuestion}</h1>

      {/* 종류 카드: 누르면 바로 만듭니다. 두 장이면 나란히, 커플 선택지가 꺼져 있으면 친구 카드 하나만 가운데에 */}
      <div className={kinds.length > 1 ? "grid grid-cols-2 gap-3" : "mx-auto grid w-1/2 grid-cols-1"}>
        {kinds.map((kind) => {
          const busy = creating === kind;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => void handleCreate(kind)}
              disabled={creating !== null}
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

      {/* 저장 실패 안내 (화면 읽기 도구가 바로 읽어 주도록 role="alert"). 어두운 배경에서도 잘 보이게 흰 띠 위에 */}
      {failed && (
        <p role="alert" className="rounded-2xl bg-white px-4 py-3 text-center text-xs font-semibold" style={{ color: UI_COLORS.accent }}>
          <Sentences text={t.createVillageFailed} />
        </p>
      )}
      {/* 이미 마을이 있는 사람: 만들지 않고 원래 마을로 돌아가기 (마을 목록에서 들어온 경우, Task 017) */}
      {backHref && (
        <Link href={backHref} className="-my-2 flex min-h-11 items-center justify-center text-sm font-semibold text-white/70 hover:text-white">
          {t.villageBack}
        </Link>
      )}
    </div>
  );
}
