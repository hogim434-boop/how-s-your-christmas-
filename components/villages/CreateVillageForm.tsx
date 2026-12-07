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

import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LanguageButton } from "@/components/LanguageButton";
import { useMessages } from "@/i18n/LocaleContext";
import { loginUrl } from "@/lib/auth/next";
import { createClient } from "@/lib/supabase/client";
import { trackXConversion } from "@/lib/analytics/xPixel";
import { initialNickname, validateNickname } from "@/lib/village/nickname";
import { UI_COLORS } from "@/lib/village/theme";
import { autoVillageName, VILLAGE_CAPACITY_MIN } from "@/lib/villages/rules";
import { recordStartStep } from "@/lib/start/funnelLog";
import { readStorage, removeStorage, writeStorage } from "@/lib/storage";
import { draftFinishPath, type StartDraft } from "@/lib/start/draft";
import type { VillageKind } from "@/types/domain";
import { Sentences } from "@/components/ui/Sentences";
import { VillageKindCards } from "@/components/villages/VillageKindCards";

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
  draft = null,
}: {
  defaultNickname?: string;
  backHref?: string | null;
  demo?: boolean;
  /** 로그인 전에 고른 종류·옷 (12.7, 주소 ?k=&p=&v=&n=). 있으면 카드를 누르지 않아도 바로 그 마을을 만듭니다 */
  draft?: StartDraft | null;
}) {
  const t = useMessages();
  const router = useRouter();
  // 만들고 있는 종류 (누른 카드에만 도는 표시를 보이고, 그동안 두 카드를 모두 잠가 마을이 두 개 생기지 않게 합니다)
  const [creating, setCreating] = useState<VillageKind | null>(null);
  const [failed, setFailed] = useState(false);
  // (12.7) 로그인 전에 고른 값으로 자동으로 만드는 중인지. 그동안은 카드 대신 「村を作っています…」만 보여 줍니다
  // 💡 카드가 잠깐 보이면 "또 고르라는 건가?" 하고 헷갈려서 (12.8 사용자 확인). 실패하거나 이미 만든 주소면 카드로 돌아갑니다
  // (12.8) 이미 마을이 있는 사람(backHref 있음)은 자동으로 만들지 않고 「自分の村へ / 新しく作る」를 먼저 묻습니다
  // 💡 원래 사용자가 첫 화면의 「村を作る」를 눌러 로그인하면, 모르는 사이 마을이 하나 더 생겼습니다 (12.8 사용자 결정)
  const [askExisting, setAskExisting] = useState(Boolean(draft) && !demo && Boolean(backHref));
  const [autoMaking, setAutoMaking] = useState(Boolean(draft) && !demo && !backHref);

  /**
   * 마을 만들기. fromDraft: 로그인 전에 고른 값으로 만들 때 (그 옷을 함께 저장하고, 꾸미기 창 없이 들어갑니다)
   */
  const handleCreate = async (kind: VillageKind, fromDraft: StartDraft | null = null) => {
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
        // (12.7) 로그인 전에 고른 값이 있으면 그 값을 실은 주소로 돌아오게 하고, 다시 만들 수 있게 표시를 지웁니다
        if (fromDraft) removeStorage(`hyc-draft-done-${fromDraft.nonce}`);
        window.location.assign(loginUrl({ next: fromDraft ? draftFinishPath(fromDraft) : "/villages/new" }));
        return;
      }
      setFailed(true);
      setCreating(null);
      setAutoMaking(false);
      return;
    }
    // 방금 생긴 "내 주민 줄"에 닉네임을 저장합니다. 보안 규칙이 본인 줄만 고치게 하므로 마을 번호만으로 내 줄이 골라집니다.
    // 로그인 이름이 닉네임 규칙(1~10자)에 맞지 않으면 저장하지 않습니다 (로그인 이름이 보이고, 메뉴에서 정할 수 있음)
    // (12.7) 로그인 전에 옷을 입혔으면 그 옷도 같은 줄에 함께 저장합니다
    const update = {
      ...(validateNickname(nickname) === "ok" ? { nickname } : {}),
      ...(fromDraft ? { character_parts: fromDraft.parts } : {}),
    };
    if (Object.keys(update).length > 0) {
      const { error: updateError } = await supabase.from("residents").update(update).eq("village_id", data.id);
      if (updateError) console.error("닉네임·옷 저장 실패", updateError);
    }
    // X 광고 관리자에 "마을 만들기 완료"를 알립니다 (광고 효과 측정용. 번호가 없으면 아무 일도 안 함)
    trackXConversion("villageCreated");
    // 💡 replace: 뒤로 가기를 눌러도 이 만들기 화면으로 돌아오지 않게 합니다 (돌아오면 마을을 또 만들 수 있어서)
    if (fromDraft) {
      // 로그인 전 만들기 흐름의 마지막 단계 기록 (로그인 전 브라우저의 표로 이어서 셉니다)
      recordStartStep("village_made", kind, fromDraft.visitor);
      // 옷은 이미 입었으니 꾸미기 창 없이 들어갑니다. ?joined=1: 막 입주한 사람에게 이용 방법을 보여 주는 표시
      router.replace(`/village/${encodeURIComponent(data.id)}?joined=1`);
      return;
    }
    router.replace(`/village/${encodeURIComponent(data.id)}?customize=1`);
  };

  // (12.7) 로그인 전에 고른 값이 주소에 있으면, 화면이 뜨자마자 그 마을을 만듭니다.
  // 💡 같은 주소가 다시 열려도(새로고침·뒤로 가기·탭 복원) 마을이 두 개 생기지 않게, 만들기 번호(nonce)를 이 브라우저에 적어 둡니다.
  //    이미 적혀 있으면 평소처럼 카드를 보여 줍니다.
  // 💡 ref: 개발 모드에서 효과가 두 번 실행돼도 한 번만 만들게 합니다
  const draftStarted = useRef(false);
  useEffect(() => {
    if (!draft || demo || draftStarted.current) return;
    draftStarted.current = true;
    const doneKey = `hyc-draft-done-${draft.nonce}`;
    if (readStorage(doneKey)) {
      // 이미 이 값으로 만든 적이 있는 주소(새로고침·뒤로 가기): 평소처럼 카드를 보여 줍니다
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAutoMaking(false);
      setAskExisting(false);
      return;
    }
    // 이미 마을이 있는 사람: 고를 때까지 기다립니다 (makeFromDraft)
    if (backHref) return;
    writeStorage(doneKey, "1");
    // 💡 데이터베이스(바깥 시스템)에 마을을 만드는 일을 시작하는 효과라, 안에서 「만드는 중」 표시를 켭니다
    void handleCreate(draft.kind, draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면이 처음 뜰 때 한 번만 실행합니다
  }, [draft, demo]);

  /** 「新しく作る」: 로그인 전에 고른 값으로 마을을 만듭니다 */
  const makeFromDraft = () => {
    if (!draft) return;
    writeStorage(`hyc-draft-done-${draft.nonce}`, "1");
    setAskExisting(false);
    setAutoMaking(true);
    void handleCreate(draft.kind, draft);
  };

  if (askExisting && backHref) {
    return (
      <div className="flex w-full max-w-xs flex-1 flex-col items-center justify-center gap-6 py-24 text-white">
        <h1 className="text-center text-[22px] font-bold tracking-tight">{t.draftHasVillageTitle}</h1>
        <div className="flex w-full flex-col gap-2">
          {/* 큰 버튼: 원래 마을로 (replace: 뒤로 가기로 이 화면에 돌아오지 않게) */}
          <Link
            href={backHref}
            replace
            className="flex h-12 w-full items-center justify-center rounded-full bg-white text-[15px] font-bold transition active:scale-[0.98]"
            style={{ color: UI_COLORS.navy }}
          >
            {t.draftGoMyVillage}
          </Link>
          {/* 작은 글자: 정말 하나 더 만들고 싶은 사람용 (예: 친구 마을이 있는데 커플 마을을 새로) */}
          <button
            type="button"
            onClick={makeFromDraft}
            className="mx-auto flex min-h-11 items-center px-3 text-[13px] font-medium text-white/70 transition hover:text-white"
          >
            {t.draftMakeNew}
          </button>
        </div>
      </div>
    );
  }

  if (autoMaking) {
    return (
      // role="status": 화면 읽기 도구가 「만드는 중」을 읽어 줍니다
      <div role="status" className="flex w-full flex-1 flex-col items-center justify-center gap-4 py-24 text-white">
        <LoaderCircle className="size-8 animate-spin text-white/80" aria-hidden="true" />
        <p className="text-[15px] font-semibold">{t.creatingVillage}</p>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-7 px-2 py-3 text-white">
      {/* 언어 고르기: 밤하늘 위 모양(dark) */}
      <div className="flex justify-end">
        <LanguageButton tone="dark" />
      </div>
      {/* 💡 whitespace-pre-line: 문구 속 줄바꿈(\n)을 화면에서도 줄바꿈으로 보여 줍니다 (일본어·한국어는 두 줄, 영어는 한 줄) */}
      <h1 className="whitespace-pre-line text-center text-[26px] font-bold leading-snug tracking-tight">{t.createVillageQuestion}</h1>

      {/* 종류 카드: 누르면 바로 만듭니다 (components/villages/VillageKindCards.tsx) */}
      <VillageKindCards onPick={(kind) => void handleCreate(kind)} busyKind={creating} />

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
