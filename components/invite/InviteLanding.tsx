"use client";

// 초대 링크를 눌렀을 때 처음 보이는 화면의 내용입니다. (F012·F013)
// 어느 마을에 초대받았는지 보여 줍니다.
//  - 로그인 전: 버튼을 누르면 로그인 화면으로 (로그인이 끝나면 이 화면으로 돌아옵니다)
//  - 로그인 후: 이 마을에서 쓸 닉네임을 적고 버튼을 누르면 입주합니다 (11.27 사용자 요청)
//  - 로그인 후: "○○ 계정으로 들어가요" + "다른 계정으로 들어가기" (12.4 사용자 요청)
//    💡 LINE·카카오로 각각 로그인한 계정은 우리 서비스에서 서로 다른 사람입니다.
//       다른 계정으로 들어가고 싶으면, 지금 계정에서 로그아웃한 뒤 로그인 화면에서 다른 수단을 고르면 됩니다.
// 초대 코드에 해당하는 마을이 없으면 "사용할 수 없는 초대 링크" 안내를 보여 줍니다.

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ExternalLink, MailOpen, MailX, RefreshCw } from "lucide-react";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import type { AuthProvider } from "@/types/domain";
import type { Messages } from "@/i18n/messages";
import { NicknameField } from "@/components/village/NicknameField";
import { useMessages } from "@/i18n/LocaleContext";
import { initialNickname, validateNickname } from "@/lib/village/nickname";
import { UI_COLORS } from "@/lib/village/theme";
import type { InviteError } from "@/lib/village/join";
import { VILLAGE_CAPACITY_MAX } from "@/lib/villages/rules";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/styles";
import { detectInApp, externalBrowserUrl, type InAppKind } from "@/lib/browser/inApp";

interface InviteLandingProps {
  /** 초대 코드 (주소의 /invite/ 뒤 부분) */
  code: string;
  /** 초대받은 마을 이름. 그런 마을이 없으면 undefined */
  villageName?: string;
  /** 이미 로그인한 사람인지 (그러면 닉네임 입력칸과 입주 버튼을 보여 줍니다) */
  loggedIn: boolean;
  /** 닉네임 입력칸에 미리 채워 둘 이름 (LINE·카카오 닉네임) */
  defaultNickname?: string;
  /** 입주하려다 실패해서 돌아왔을 때의 이유 */
  error?: InviteError;
  /** 지금 로그인한 수단 (로그인 전이거나 읽지 못했으면 null) */
  provider?: AuthProvider | null;
}

/** 로그인 수단의 화면 이름. LINE·Google은 어느 언어든 그대로, 카카오만 언어별로 씁니다 */
function providerName(provider: AuthProvider, t: Messages): string {
  if (provider === "kakao") return t.providerKakao;
  return provider === "line" ? "LINE" : "Google";
}

// 브라우저 정보는 바뀌지 않으므로 "구독"할 것이 없습니다 (useSyncExternalStore가 요구하는 모양만 맞춥니다)
const noSubscribe = () => () => {};

/**
 * 지금 라인·카카오톡 안의 브라우저인지. 서버에서 그릴 때는 알 수 없으므로 null.
 * 💡 useSyncExternalStore: 서버 값(null)과 브라우저 값을 따로 주어, 서버가 그린 화면과 어긋나는 오류 없이
 *    브라우저에서만 알 수 있는 값(userAgent)을 읽는 React 공식 방법입니다.
 */
function useInApp(): InAppKind | null {
  return useSyncExternalStore(
    noSubscribe,
    () => detectInApp(navigator.userAgent),
    () => null,
  );
}

const CARD = "flex w-full max-w-sm flex-col items-center gap-3 rounded-[28px] bg-white px-6 py-8 text-center shadow-[0_12px_48px_rgba(20,26,54,0.14)]";

export function InviteLanding({ code, villageName, loggedIn, defaultNickname = "", error, provider = null }: InviteLandingProps) {
  const t = useMessages();
  const [nickname, setNickname] = useState(() => initialNickname(defaultNickname));
  // 다른 계정으로 바꾸는 중 (로그아웃이 끝날 때까지 버튼을 잠급니다)
  const [switching, setSwitching] = useState(false);
  // 라인·카카오톡 안의 브라우저면 "브라우저로 열기" 버튼을 보여 줍니다 (12.4)
  const inApp = useInApp();

  // ── 없는 초대 코드 ──
  if (!villageName) {
    return (
      <div className={CARD} style={{ color: UI_COLORS.navy }}>
        <span
          className="flex size-16 items-center justify-center rounded-[22px]"
          style={{ backgroundColor: UI_COLORS.surface, color: UI_COLORS.muted }}
        >
          <MailX className="size-8" aria-hidden="true" />
        </span>
        <h1 className="mt-1 text-xl font-bold tracking-tight">{t.inviteInvalidTitle}</h1>
        <p className="text-sm" style={{ color: UI_COLORS.muted }}>
          {t.inviteInvalidDesc}
        </p>
        <Link href="/" className={`${SECONDARY_BUTTON} mt-3`}>
          {t.backToStart}
        </Link>
      </div>
    );
  }

  // 입주 주소. "여는 것 자체가 입주"인 주소라서 미리 불러오지 않도록 <Link>가 아닌 <form>·<a>로 갑니다
  const joinHref = `/invite/${encodeURIComponent(code)}/join`;
  // 초대 코드를 로그인 화면에 넘깁니다 (로그인이 끝나면 이 화면으로 돌아와 닉네임을 정합니다)
  const loginHref = `/?invite=${encodeURIComponent(code)}`;

  // 다른 계정으로 들어가기: 지금 계정에서 로그아웃 → 초대 코드를 기억한 로그인 화면으로.
  // 거기서 다른 수단(LINE·카카오·Google)을 고르면, 로그인이 끝난 뒤 이 초대 화면으로 돌아옵니다
  const switchAccount = () => {
    if (switching) return;
    setSwitching(true);
    void createSupabaseClient()
      .auth.signOut()
      .catch(() => undefined)
      // "새로 열기"로 이동해서 이전 계정의 화면 기억을 비웁니다
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      .finally(() => window.location.assign(loginHref));
  };

  return (
    <div className={CARD} style={{ color: UI_COLORS.navy }}>
      <span
        className="flex size-16 items-center justify-center rounded-[22px]"
        style={{ backgroundColor: `${UI_COLORS.accent}1a`, color: UI_COLORS.accent }}
      >
        <MailOpen className="size-8" aria-hidden="true" />
      </span>
      <p className="mt-1 text-sm" style={{ color: UI_COLORS.muted }}>
        {t.inviteLandingTitle}
      </p>
      <h1 className="break-words text-2xl font-bold tracking-tight">{villageName}</h1>
      {/* 입주하려다 실패해서 돌아온 경우의 안내 (화면 읽기 도구가 바로 읽어 주도록 role="alert") */}
      {error && (
        <p role="alert" className="text-sm font-semibold" style={{ color: UI_COLORS.accent }}>
          {error === "couple_full"
            ? t.inviteCoupleFull
            : error === "village_full"
              ? t.inviteVillageFull.replace("{max}", String(VILLAGE_CAPACITY_MAX))
              : t.inviteJoinFailed}
        </p>
      )}
      {/* 가득 찬 마을에는 들어갈 수 없으므로 버튼을 보여 주지 않습니다 */}
      {error !== "couple_full" &&
        error !== "village_full" &&
        (loggedIn ? (
          // 💡 method="get": 버튼을 누르면 입력칸의 값이 주소 뒤(?nickname=값)에 붙어 입주 주소로 갑니다
          <form action={joinHref} method="get" className="mt-3 flex w-full flex-col gap-3">
            <NicknameField id="invite-nickname" value={nickname} onChange={setNickname} />
            <button type="submit" className={PRIMARY_BUTTON} disabled={validateNickname(nickname) !== "ok" || switching}>
              {t.inviteEnter}
            </button>
            {/* 지금 어느 계정으로 들어가는지 + 다른 계정으로 바꾸기 (12.4) */}
            <div className="flex flex-col items-center gap-0.5">
              {provider && (
                <p className="text-xs" style={{ color: UI_COLORS.muted }}>
                  {t.inviteSignedInAs.replace("{provider}", providerName(provider, t))}
                </p>
              )}
              <button
                type="button"
                onClick={switchAccount}
                disabled={switching}
                className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold underline underline-offset-2 transition active:bg-black/5 disabled:opacity-50"
                style={{ color: UI_COLORS.navy }}
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                {t.inviteSwitchAccount}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-3 flex w-full flex-col items-center gap-2">
            <a href={loginHref} className={PRIMARY_BUTTON}>
              {t.inviteEnter}
            </a>
            {/* 라인·카카오톡 안의 브라우저: 로그인 도중 Safari로 넘어가며 꼬일 수 있어 바깥 브라우저로 여는 길을 둡니다 (12.4)
                💡 버튼을 누르는 순간의 주소를 써야 하므로 href가 아닌 onClick에서 주소를 만듭니다 */}
            {inApp && (
              <>
                <button
                  type="button"
                  onClick={() => window.location.assign(externalBrowserUrl(inApp, window.location.href))}
                  className={SECONDARY_BUTTON}
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                  {t.openInBrowser}
                </button>
                <p className="text-xs" style={{ color: UI_COLORS.muted }}>
                  {t.openInBrowserHint}
                </p>
              </>
            )}
          </div>
        ))}
      <p className="text-xs" style={{ color: UI_COLORS.muted }}>
        {t.appName}
      </p>
    </div>
  );
}
