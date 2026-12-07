"use client";

// 로그인 없이 시작하는 마을 만들기 화면입니다. 주소: /start  (12.7 사용자 결정)
//
//  ① 누구와?  友達と / 恋人と        (마을 만들기 화면의 카드 두 장)
//  ② 옷 입히기                        (마을 안에서 쓰던 캐릭터 꾸미기 창 그대로)
//  ③ 로그인                           (꾸민 캐릭터를 보여 주고, 화면 언어에 맞는 큰 로그인 버튼 하나 + 「他の方法でログイン」)
//  → 로그인이 끝나면 /villages/new?k=..&p=.. 가 열려 그 종류·옷으로 마을이 바로 생기고 3D 마을로 들어갑니다
//
// 💡 왜 로그인을 맨 뒤로?
//    광고로 처음 온 사람의 대부분이 "로그인부터 하라는" 첫 화면에서 떠났습니다(12.7 기준 방문자의 8~11%만 가입).
//    직접 꾸민 캐릭터가 화면에 서 있으면 로그인이 "가입"이 아니라 "저장"처럼 느껴집니다.
//    같은 시즌 일본 중고생 서비스(デコマイツリー)도 로그인 없이 만들기부터 시작합니다.
// 💡 고른 값은 로그인 주소에 실어 보냅니다 (lib/start/draft.ts): X 안에서 LINE으로 로그인하면 다른 브라우저로 넘어가기 때문
// 💡 ③ 단계에서는 주소창에도 고른 값을 적어 둡니다(/start?k=..). Google 안내의 「링크 복사」로 Safari에서 열어도 ③부터 이어집니다

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { LanguageButton } from "@/components/LanguageButton";
import { CharacterEditor } from "@/components/character/CharacterEditor";
import { CharacterPreview } from "@/components/character/CharacterPreview";
import { LoginButtons } from "@/components/auth/LoginButtons";
import { VillageKindCards } from "@/components/villages/VillageKindCards";
import { useMessages } from "@/i18n/LocaleContext";
import { DEFAULT_PARTS } from "@/lib/character/parts";
import { draftFinishPath, draftQuery, newDraftNonce, parseDraft, type StartDraft } from "@/lib/start/draft";
import { recordStartStep } from "@/lib/start/funnelLog";
import { visitorKey } from "@/lib/village/inviteLog";
import { UI_COLORS } from "@/lib/village/theme";
import type { CharacterParts, VillageKind } from "@/types/domain";

type Step = "kind" | "dress" | "login";

interface StartFlowProps {
  /** 이미 로그인한 사람이면 ③ 로그인 단계를 건너뛰고 바로 마을을 만듭니다 */
  signedIn: boolean;
}

export function StartFlow({ signedIn }: StartFlowProps) {
  const t = useMessages();
  const router = useRouter();
  const [step, setStep] = useState<Step>("kind");
  const [kind, setKind] = useState<VillageKind>("friends");
  const [parts, setParts] = useState<CharacterParts>(DEFAULT_PARTS);
  // 이번 만들기의 번호: 로그인 뒤 같은 주소가 다시 열려도 마을이 두 번 생기지 않게 (CreateVillageForm)
  const [nonce, setNonce] = useState<string | null>(null);

  // 주소에 고른 값이 있으면(③에서 링크를 복사해 다른 브라우저로 연 경우) ③부터 이어서 보여 줍니다
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const saved = parseDraft((name) => params.get(name));
    if (!saved) return;
    // 💡 주소(바깥 시스템)에서 읽은 값으로 화면을 맞추는 한 번뿐인 동기화라 효과 안에서 바꿉니다
    /* eslint-disable react-hooks/set-state-in-effect */
    setKind(saved.kind);
    setParts(saved.parts);
    setNonce(saved.nonce);
    setStep("login");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  /** 지금까지 고른 값 (③과 로그인 주소에 씁니다) */
  const draft: StartDraft | null = nonce ? { kind, parts, visitor: visitorKey(), nonce } : null;

  const pickKind = (picked: VillageKind) => {
    recordStartStep("kind_pick", picked);
    setKind(picked);
    setStep("dress");
  };

  const finishDress = (dressed: CharacterParts) => {
    recordStartStep("dress_done");
    setParts(dressed);
    const next: StartDraft = { kind, parts: dressed, visitor: visitorKey(), nonce: nonce ?? newDraftNonce() };
    setNonce(next.nonce);
    // 이미 로그인한 사람: 로그인 없이 바로 마을 만들기
    if (signedIn) {
      router.push(draftFinishPath(next));
      return;
    }
    // ③: 주소창에도 고른 값을 적어 둡니다 (화면을 새로 불러오지 않고 글자만 바꿈)
    window.history.replaceState(window.history.state, "", `/start?${draftQuery(next)}`);
    setStep("login");
  };

  const goBack = (to: Step) => {
    if (to !== "login") window.history.replaceState(window.history.state, "", "/start");
    setStep(to);
  };

  // 로그인 주소 뒤에 붙일 값: 로그인이 끝나면 고른 값을 실은 마을 만들기 주소로 돌아옵니다
  const loginQuery = draft ? `?${new URLSearchParams({ next: draftFinishPath(draft) }).toString()}` : "";
  // LINE 앱(LIFF)으로 갈 때는 next 안에 주소를 겹쳐 넣지 않고 고른 값만 평평하게 보냅니다 (LINE이 값을 한 번 풀어서 겹친 주소가 깨짐, 12.7)
  const liffQuery = draft ? `?${draftQuery(draft)}` : undefined;

  return (
    <div className="flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
      {/* 위 줄: 뒤로 가기 + 언어 고르기 */}
      <div className="flex items-center justify-between">
        {step === "kind" ? (
          <Link href="/" aria-label={t.startBack} className="-ml-2 flex size-11 items-center justify-center rounded-full text-white/80 transition hover:text-white active:scale-90">
            <ChevronLeft className="size-6" aria-hidden="true" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => goBack(step === "login" ? "dress" : "kind")}
            aria-label={t.startBack}
            className="-ml-2 flex size-11 items-center justify-center rounded-full text-white/80 transition hover:text-white active:scale-90"
          >
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
        )}
        <LanguageButton tone="dark" />
      </div>

      {step === "kind" && (
        <div className="flex flex-1 flex-col justify-center gap-7 pb-10">
          <h1 className="whitespace-pre-line text-center text-[26px] font-bold leading-snug tracking-tight">{t.createVillageQuestion}</h1>
          <VillageKindCards onPick={pickKind} />
        </div>
      )}

      {step === "dress" && (
        // 마을 안 꾸미기 창과 같은 흰 패널 위에 그대로 올립니다
        <div className="flex flex-col gap-3 rounded-[28px] bg-white px-5 pb-5 pt-4" style={{ color: UI_COLORS.navy }}>
          <h1 className="text-[17px] font-bold tracking-tight">{t.customize}</h1>
          <CharacterEditor initial={parts} onConfirm={finishDress} />
        </div>
      )}

      {step === "login" && (
        <div className="flex flex-1 flex-col justify-center gap-6 pb-6">
          <h1 className="text-center text-[24px] font-bold leading-snug tracking-tight">{t.startLoginTitle}</h1>
          {/* 방금 꾸민 내 캐릭터: "이 아이를 저장하려면 로그인" */}
          <CharacterPreview parts={parts} label={t.customize} />
          <div className="mx-auto w-full max-w-xs">
            <LoginButtons query={loginQuery} liffQuery={liffQuery} onTap={(provider) => recordStartStep("login_tap", provider)} />
          </div>
        </div>
      )}
    </div>
  );
}
