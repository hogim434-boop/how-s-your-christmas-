"use client";

// 로그인 없이 시작하는 마을 만들기 화면입니다. 주소: /start  (12.7 사용자 결정)
//
//  ① 누구와?  友達と / 恋人と        (마을 만들기 화면의 카드 두 장)
//  ② 옷 입히기                        (10단계 트리 앞에 선 내 캐릭터 + 마을 안과 같은 E2 회전 캐러셀, 12.10)
//  ③ 로그인                           (② 장면 그대로 캐릭터가 손을 흔들고, 화면 언어에 맞는 큰 로그인 버튼 하나 + 「他の方法でログイン」)
//  → 로그인이 끝나면 /villages/new?k=..&p=.. 가 열려 그 종류·옷으로 마을이 바로 생기고 3D 마을로 들어갑니다
//
// 💡 왜 로그인을 맨 뒤로?
//    광고로 처음 온 사람의 대부분이 "로그인부터 하라는" 첫 화면에서 떠났습니다(12.7 기준 방문자의 8~11%만 가입).
//    직접 꾸민 캐릭터가 화면에 서 있으면 로그인이 "가입"이 아니라 "저장"처럼 느껴집니다.
//    같은 시즌 일본 중고생 서비스(デコマイツリー)도 로그인 없이 만들기부터 시작합니다.
// 💡 고른 값은 로그인 주소에 실어 보냅니다 (lib/start/draft.ts): X 안에서 LINE으로 로그인하면 다른 브라우저로 넘어가기 때문
// 💡 ③ 단계에서는 주소창에도 고른 값을 적어 둡니다(/start?k=..). Google 안내의 「링크 복사」로 Safari에서 열어도 ③부터 이어집니다
//
// (12.8) 초대 모드: 로그인하지 않은 사람이 초대 링크(/invite/코드)를 열면 같은 화면을 ①만 빼고 씁니다.
//   ② 옷 입히기 → ③ 로그인 → 로그인이 끝나면 /invite/코드/join?p=옷 이 열려 바로 입주 + 옷 저장 (닉네임은 로그인 이름)
//   위에는 「○○に招待されました」를 계속 보여 줍니다. 단계 기록은 초대 흐름 기록(guest_*)으로 남깁니다

import { useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { LanguageButton } from "@/components/LanguageButton";
import { DressCarousel } from "@/components/character/DressCarousel";
import { LoginButtons } from "@/components/auth/LoginButtons";
import { LoginSheet } from "@/components/auth/LoginSheet";
import { noticeText } from "@/components/auth/LoginScreen";
import { VillageKindCards } from "@/components/villages/VillageKindCards";
import { LocaleContext, useMessages } from "@/i18n/LocaleContext";
import { parseAuthError, type AuthError } from "@/lib/auth/next";
import { finalizeParts } from "@/lib/character/dressState";
import { DEFAULT_PARTS } from "@/lib/character/parts";
import {
  draftFinishPath,
  draftQuery,
  inviteJoinPath,
  newDraftNonce,
  parseDraft,
  parsePartsParam,
  partsParam,
  type StartDraft,
} from "@/lib/start/draft";
import { recordStartStep } from "@/lib/start/funnelLog";
import { recordInviteGuestStep, recordInviteLanding, visitorKey } from "@/lib/village/inviteLog";
import { StartBackdrop } from "./StartBackdrop";
import { DRESS_BG_SRC, StartDressScene } from "./StartDressScene";
import type { CharacterParts, VillageKind } from "@/types/domain";

type Step = "kind" | "dress" | "login";

/** 카드를 누른 뒤 다음 단계로 넘어가기까지 기다리는 시간(밀리초). 고른 카드가 빛나는 걸 보여 줄 만큼만 */
const PICK_FEEDBACK_MS = 220;

/** 단계가 바뀔 때 밀려 들어오는 움직임 (앞으로 = 오른쪽에서, 뒤로 = 왼쪽에서). app/globals.css의 step-in-* */
const STEP_IN = {
  forward: "motion-safe:animate-[step-in-forward_380ms_cubic-bezier(0.2,0.8,0.2,1)_backwards]",
  back: "motion-safe:animate-[step-in-back_380ms_cubic-bezier(0.2,0.8,0.2,1)_backwards]",
} as const;

/** 초대 모드에서 받는 값 (12.8) */
export interface StartInvite {
  /** 초대 코드 (주소의 /invite/ 뒤 부분) */
  code: string;
  /** 초대받은 마을 이름 */
  villageName: string;
}

interface StartFlowProps {
  /** 이미 로그인한 사람이면 ③ 로그인 단계를 건너뛰고 바로 마을을 만듭니다 */
  signedIn: boolean;
  /** 있으면 초대 모드: ①을 건너뛰고 옷 입히기부터, 로그인 뒤에는 그 마을에 입주합니다 (로그인 전 사람만) */
  invite?: StartInvite;
}

export function StartFlow({ signedIn, invite }: StartFlowProps) {
  const t = useMessages();
  // 지금 화면 언어 (서버가 마을 이름을 이 언어로 만들도록 고른 값에 함께 싣습니다)
  const locale = useContext(LocaleContext);
  const router = useRouter();
  const [step, setStep] = useState<Step>(invite ? "dress" : "kind");
  const [kind, setKind] = useState<VillageKind>("friends");
  const [parts, setParts] = useState<CharacterParts>(DEFAULT_PARTS);
  // Coming soon 펫에 멈춰 있을 때 장면에만 보여 주는 모습 (저장 안 함, 12.11)
  const [petPreview, setPetPreview] = useState<CharacterParts | null>(null);
  // 이번 만들기의 번호: 로그인 뒤 같은 주소가 다시 열려도 마을이 두 번 생기지 않게 (CreateVillageForm)
  const [nonce, setNonce] = useState<string | null>(null);
  // 마지막으로 움직인 방향 (단계가 들어오는 방향을 정합니다). 처음 화면은 null → 밀려 들어오지 않고 차례로 떠오르기만
  const [direction, setDirection] = useState<keyof typeof STEP_IN | null>(null);
  // 방금 고른 종류: 다음 단계로 넘어가기 전 잠깐 그 카드를 빛나게 합니다
  const [picked, setPicked] = useState<VillageKind | null>(null);
  // 로그인 실패·취소 뒤 돌아왔을 때의 안내 (?auth=, 12.9). 그때는 로그인 단계로 바로 열립니다
  const [authError, setAuthError] = useState<AuthError | undefined>(undefined);
  // (12.9) 초대 모드: 이미 이 마을에 사는 사람이 옷 입히기를 건너뛰고 로그인하는 창
  const [showResidentLogin, setShowResidentLogin] = useState(false);
  // 💡 useCallback: 로그인 창이 "닫기 함수가 바뀌었다"며 뒤로 가기 기록을 다시 만들지 않게 같은 함수를 유지합니다
  const closeResidentLogin = useCallback(() => setShowResidentLogin(false), []);

  // 초대 모드: 초대 입구를 봤다는 기록 (예전 흰 초대 카드와 같은 기록, 마이그레이션 31)
  // 💡 모듈 밖이 아닌 ref로: 개발 모드에서 효과가 두 번 실행돼도 한 번만 남깁니다
  const inviteLanded = useRef(false);
  useEffect(() => {
    if (!invite || inviteLanded.current) return;
    inviteLanded.current = true;
    // 로그인을 취소하고 돌아온 것이면 입구 방문을 두 번 세지 않습니다 (12.9)
    if (new URLSearchParams(window.location.search).has("auth")) return;
    recordInviteLanding(invite.code);
  }, [invite]);

  // 주소에 고른 값이 있으면(③에서 링크를 복사해 다른 브라우저로 연 경우) ③부터 이어서 보여 줍니다
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    /* eslint-disable react-hooks/set-state-in-effect */
    setAuthError(parseAuthError(params.get("auth")));
    if (invite) {
      // 초대 모드는 옷(p)만 주소에 적어 둡니다
      const savedParts = parsePartsParam(params.get("p"));
      if (!savedParts) return;
      setParts(savedParts);
      setStep("login");
      /* eslint-enable react-hooks/set-state-in-effect */
      return;
    }
    const saved = parseDraft((name) => params.get(name));
    if (!saved) return;
    // 💡 주소(바깥 시스템)에서 읽은 값으로 화면을 맞추는 한 번뿐인 동기화라 효과 안에서 바꿉니다
    //    (경고 끄기는 이 효과 맨 위에 한 번만: 이 규칙은 효과 하나에 한 번만 알립니다)
    setKind(saved.kind);
    setParts(saved.parts);
    setNonce(saved.nonce);
    setStep("login");
  }, [invite]);

  /** 지금까지 고른 값 (③과 로그인 주소에 씁니다) */
  const draft: StartDraft | null = nonce ? { kind, parts, visitor: visitorKey(), nonce, locale } : null;

  const pickKind = (choice: VillageKind) => {
    recordStartStep("kind_pick", choice);
    setKind(choice);
    setPicked(choice);
    // 고른 카드가 빛나는 걸 잠깐 보여 준 뒤 다음 단계로 (기다리는 동안 두 카드 모두 잠겨 두 번 눌리지 않습니다)
    window.setTimeout(() => {
      setDirection("forward");
      setStep("dress");
      setPicked(null);
    }, PICK_FEEDBACK_MS);
  };

  const finishDress = (dressed: CharacterParts) => {
    if (invite) {
      recordInviteGuestStep(invite.code, "guest_dress_done");
      setParts(dressed);
      // ③: 주소창에도 옷을 적어 둡니다 (?lang= 같은 원래 값은 그대로 두고 p만 더함)
      const params = new URLSearchParams(window.location.search);
      params.set("p", partsParam(dressed));
      window.history.replaceState(window.history.state, "", `${window.location.pathname}?${params.toString()}`);
      setDirection("forward");
      setStep("login");
      return;
    }
    recordStartStep("dress_done");
    setParts(dressed);
    const next: StartDraft = { kind, parts: dressed, visitor: visitorKey(), nonce: nonce ?? newDraftNonce(), locale };
    setNonce(next.nonce);
    // 이미 로그인한 사람: 로그인 없이 바로 마을 만들기
    if (signedIn) {
      router.push(draftFinishPath(next));
      return;
    }
    // ③: 주소창에도 고른 값을 적어 둡니다 (화면을 새로 불러오지 않고 글자만 바꿈)
    window.history.replaceState(window.history.state, "", `/start?${draftQuery(next)}`);
    setDirection("forward");
    setStep("login");
  };

  const goBack = (to: Step) => {
    if (to !== "login") {
      if (invite) {
        // 초대 모드: 주소에서 옷(p)만 지웁니다 (초대 주소·?lang= 은 그대로)
        const params = new URLSearchParams(window.location.search);
        params.delete("p");
        const rest = params.toString();
        window.history.replaceState(window.history.state, "", `${window.location.pathname}${rest ? `?${rest}` : ""}`);
      } else {
        window.history.replaceState(window.history.state, "", "/start");
      }
    }
    setDirection("back");
    setStep(to);
  };

  // 로그인 주소 뒤에 붙일 값: 로그인이 끝나면 고른 값을 실은 마을 만들기 주소로 돌아옵니다
  // 초대 모드: 옷을 실은 입주 주소 + 초대 코드 (초대 코드는 로그인 도중 브라우저가 바뀌어도 따라다닙니다)
  const loginQuery = invite
    ? `?${new URLSearchParams({ next: inviteJoinPath(invite.code, parts), invite: invite.code }).toString()}`
    : draft
      ? `?${new URLSearchParams({ next: draftFinishPath(draft) }).toString()}`
      : "";
  // LINE 앱(LIFF)으로 갈 때는 next 안에 주소를 겹쳐 넣지 않고 고른 값만 평평하게 보냅니다 (LINE이 값을 한 번 풀어서 겹친 주소가 깨짐, 12.7)
  // 초대 모드도 같은 이유로 초대 코드 + 옷만 평평하게 (lib/auth/lineStart.ts가 입주 주소로 다시 조립)
  const liffQuery = invite
    ? `?${new URLSearchParams({ invite: invite.code, p: partsParam(parts) }).toString()}`
    : draft
      ? `?${draftQuery(draft)}`
      : undefined;
  const onLoginTap = (provider: string) =>
    invite ? recordInviteGuestStep(invite.code, "guest_login_tap") : recordStartStep("login_tap", provider);

  // ①에서 ② 배경 사진(10단계 트리)을 미리 받아 둡니다 (옷 입히기로 넘어갔을 때 빈 화면이 보이지 않게)
  useEffect(() => {
    if (step !== "kind") return;
    const img = new Image();
    img.src = DRESS_BG_SRC;
  }, [step]);

  // 단계 칸에 붙일 움직임 (key={step}이 바뀌면 칸이 새로 그려져 움직임이 처음부터 나옵니다)
  const stepIn = direction ? STEP_IN[direction] : "";

  // 초대 모드: 어느 마을에 초대받았는지 (첫 화면의 초대 표시와 같은 금빛 알약)
  const invitePill = invite && (
    <p
      className="relative mx-auto max-w-full break-words rounded-full border px-5 py-2 text-center text-sm font-semibold backdrop-blur-md"
      style={{ backgroundColor: "rgba(20, 26, 54, 0.55)", borderColor: "#f0d9a466", color: "#f0d9a4" }}
    >
      {t.invitedTo.replace("{name}", invite.villageName)}
    </p>
  );

  return (
    <div className="relative flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
      {/* 배경: 아래쪽 불빛 번짐 + 천천히 내리는 눈 (12.8) */}
      <StartBackdrop />
      {/* ③ 단계: 내 집 앞에서 손을 흔드는 내 캐릭터 (단계 칸 밖에 두어야 화면에 딱 붙습니다) */}
      {/* ②·③ 배경: 10단계 트리 앞에 선 내 캐릭터 (12.10). ③ 로그인에서는 배경이 바뀌지 않고 그 자리에서 손을 흔듭니다
          💡 두 단계에서 같은 자리에 그려서, 단계가 바뀌어도 장면이 새로 만들어지지 않고 그대로 이어집니다 */}
      {(step === "dress" || step === "login") && (
        <StartDressScene
          parts={step === "dress" && petPreview ? petPreview : parts}
          label={t.customize}
          wave={step === "login"}
          bubble={t.homeSceneBubble}
        />
      )}
      {/* ② 옷 입히기 (12.10 E2): 10단계 트리 앞에 선 내 캐릭터 + 위에 얹은 고르기 화면 (위 줄·초대 표시도 고르기 화면이 그립니다) */}
      {step === "dress" && (
        <>
          <h1 className="sr-only">{t.customize}</h1>
          <DressCarousel
            parts={parts}
            onChange={setParts}
            onConfirm={() => finishDress(finalizeParts(parts))}
            // 펫도 고를 수 있습니다 (12.11, 강아지만. 나머지는 Coming soon)
            showPet
            onPreview={setPetPreview}
            topLeft={
              invite ? (
                // 초대 모드의 첫 단계: 돌아갈 앞 단계가 없습니다
                <span aria-hidden="true" className="size-11" />
              ) : (
                <button
                  type="button"
                  onClick={() => goBack("kind")}
                  aria-label={t.startBack}
                  className="flex size-11 items-center justify-center rounded-full bg-[#141a36]/55 text-white transition active:scale-90"
                >
                  <ChevronLeft className="size-6" aria-hidden="true" />
                </button>
              )
            }
            // 언어 고르기는 ①·③ 단계에만 둡니다 (② 위 줄에 여자/남자와 함께 두면 좁아서 겹침)
            topRight={<span aria-hidden="true" className="size-11" />}
            notice={invitePill}
            footer={
              // (12.9) 초대 모드: 이미 이 마을 주민인데 로그인이 풀린 브라우저로 링크를 다시 연 사람 → 옷 입히기를 건너뛰고 로그인
              invite && (
                <p className="flex items-center justify-center gap-1 text-[12px] text-white/70">
                  {t.inviteResidentLogin}
                  <button
                    type="button"
                    onClick={() => setShowResidentLogin(true)}
                    className="min-h-11 px-1 font-semibold text-white/90 underline underline-offset-4 transition hover:text-white"
                  >
                    {t.loginLink}
                  </button>
                </p>
              )
            }
          />
        </>
      )}

      {/* 위 줄: 뒤로 가기 + 언어 고르기. relative: 배경보다 위에 그립니다 (② 옷 입히기는 고르기 화면이 따로 그림) */}
      {step !== "dress" && (
      <div className="relative flex items-center justify-between">
        {step === "kind" ? (
          <Link href="/" aria-label={t.startBack} className="-ml-2 flex size-11 items-center justify-center rounded-full text-white/80 transition hover:text-white active:scale-90">
            <ChevronLeft className="size-6" aria-hidden="true" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => goBack(step === "login" ? "dress" : "kind")}
            aria-label={t.startBack}
            // ② 옷 입히기와 같은 어두운 동그라미 버튼 (밝은 트리 사진 위에서도 잘 보이게, 12.10 사용자 요청)
            className="flex size-11 items-center justify-center rounded-full bg-[#141a36]/55 text-white transition active:scale-90"
          >
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
        )}
        <LanguageButton tone="dark" />
      </div>
      )}

      {/* 초대 모드: 어느 마을에 초대받았는지 (② 옷 입히기에서는 고르기 화면 위쪽에 보임) */}
      {step !== "dress" && invitePill}

      {/* 로그인 실패·취소 뒤 돌아왔을 때의 안내 (12.9). 로그인 단계에서만 */}
      {step === "login" && authError && (
        <p role="alert" className="relative mx-auto max-w-full rounded-full bg-[#141a36]/60 px-4 py-1.5 text-center text-[13px] text-white/90 backdrop-blur-md">
          {noticeText(t, authError)}
        </p>
      )}

      {step === "kind" && (
        <div key="kind" className={`relative flex flex-1 flex-col justify-center gap-7 pb-10 ${stepIn}`}>
          {/* 처음 들어올 때만(방향 없음) 제목·카드가 차례로 떠오릅니다. 뒤로 돌아왔을 때는 칸 전체가 왼쪽에서 들어오므로 생략 */}
          <h1
            className={`whitespace-pre-line text-center text-[26px] font-bold leading-snug tracking-tight ${direction ? "" : "motion-safe:animate-[start-rise_450ms_cubic-bezier(0.2,0.8,0.2,1)_backwards]"}`}
          >
            {t.createVillageQuestion}
          </h1>
          <VillageKindCards onPick={pickKind} selected={picked} stagger={!direction} />
        </div>
      )}

      {invite && (
        <LoginSheet
          open={showResidentLogin}
          onClose={closeResidentLogin}
          query={`?${new URLSearchParams({ invite: invite.code }).toString()}`}
        />
      )}

      {step === "login" && (
        // 장면이 화면을 채우고, 로그인 버튼만 아래에 둡니다. 「ログイン」 제목은 화면 읽기 도구에만 (부담 줄이기, 12.8)
        <div key="login" className={`relative flex flex-1 flex-col justify-end pb-2 ${stepIn}`}>
          <h1 className="sr-only">{t.startLoginTitle}</h1>
          <div className="mx-auto w-full max-w-xs">
            <LoginButtons query={loginQuery} liffQuery={liffQuery} onTap={onLoginTap} continueLabels />
          </div>
        </div>
      )}
    </div>
  );
}
