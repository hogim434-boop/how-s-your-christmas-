"use client";

// 로그인 화면의 내용입니다. (F010 로그인, F012 초대 링크, F015 coming soon)
// 버튼을 누르면 진짜 LINE·카카오 로그인이 시작됩니다. (로드맵 Task 007)
//  - LINE: 미리 받아 둔 LINE 로그인 주소로 바로 이동(못 받았으면 /auth/line/start) → LINE 앱·로그인 화면 → /auth/line/callback (12.6)
//  - 카카오: /auth/kakao/start → 카카오 로그인 화면 → /auth/kakao/callback (11.27: LINE처럼 우리 서버가 직접 통신)
//  - 구글: /auth/google/start → 구글 로그인 화면 → /auth/google/callback (12.1, 같은 직접 통신 방식)
//  로그인이 끝나면 서버가 알맞은 화면(가려던 곳·초대받은 마을·내 마을·마을 만들기)으로 보내 줍니다.

import type { CSSProperties } from "react";
import { DM_Serif_Display } from "next/font/google";
import { MessageCircle } from "lucide-react";
import { LanguageButton } from "@/components/LanguageButton";
import { InstagramIcon } from "@/components/ui/InstagramIcon";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { INSTAGRAM_URL } from "@/lib/links";
import { GoogleLoginButton } from "./GoogleLoginButton";
import { KakaoLoginButton } from "./KakaoLoginButton";
import { LineLoginButton } from "./LineLoginButton";
import { useLogoGlow } from "./LogoGlow";
import { useMessages } from "@/i18n/LocaleContext";
import type { Messages } from "@/i18n/messages";
import type { AuthError, Notice } from "@/lib/auth/next";
import { Sentences } from "@/components/ui/Sentences";

// 로고 전용 글꼴: 굵기 차이가 뚜렷한 세리프(획 끝에 삐침이 있는 글꼴)의 기울임꼴.
// 💡 next/font: 글꼴 파일을 우리 사이트에서 직접 내려 주어, 글꼴이 늦게 바뀌며 화면이 덜컹거리는 일을 막아 줍니다.
const logoFont = DM_Serif_Display({ weight: "400", style: "italic", subsets: ["latin"], display: "swap" });

/** 화면 위 글자·장식 색 (밤하늘 위에 올라갑니다) */
const TITLE_COLORS = {
  /** 트리 꼭대기 별과 같은 샴페인 금색 */
  gold: "#f0d9a4",
  /** 안내 상자 바탕: 밤하늘색을 살짝 비치게 */
  glass: "rgba(20, 26, 54, 0.55)",
} as const;

/** 등장 움직임: 아래에서 살짝 떠오르며 나타납니다 ("움직임 줄이기"를 켠 사람에게는 움직이지 않습니다) */
const RISE = "motion-safe:animate-[title-rise_900ms_cubic-bezier(0.2,0.8,0.2,1)_both]";
/** 등장을 ms(밀리초)만큼 늦춥니다. 위에서부터 차례로 나타나게 하려고 요소마다 다른 값을 줍니다 */
const delay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

interface LoginScreenProps {
  /** 초대 링크의 코드 (초대로 온 것이 아니면 없음) */
  inviteCode?: string;
  /** 초대받은 마을의 이름 */
  inviteVillageName?: string;
  /** 로그인 전에 가려던 주소 (로그인 뒤 그곳으로 돌아갑니다) */
  next?: string;
  /** 로그인 실패·취소 안내 종류 */
  error?: AuthError;
  /** 그 밖의 안내 종류 */
  notice?: Notice;
}

/** 안내 종류 → 보여 줄 문구 */
function noticeText(t: Messages, error?: AuthError, notice?: Notice): string | null {
  if (error === "cancelled") return t.loginCancelled;
  if (error === "state_mismatch") return t.loginStateMismatch;
  if (error === "config") return t.loginConfigError;
  if (error === "failed") return t.loginFailed;
  if (notice === "not_resident") return t.notResidentNotice;
  return null;
}

/** 로그인 버튼 색: 각 서비스의 대표 색 */
const BRAND = {
  line: { backgroundColor: "#06C755", color: "#ffffff" },
  kakao: { backgroundColor: "#FEE500", color: "#191600" },
  // 구글 버튼 규칙: 흰 바탕 + 회색 테두리 + 거의 검은 글자
  google: { backgroundColor: "#FFFFFF", color: "#1F1F1F", borderColor: "#747775" },
} as const;

/**
 * 세 로그인 버튼이 함께 쓰는 모양 (12.1: 구글이 더해져 버튼이 셋이 되면서 화면을 덜 가리게 줄였습니다)
 *  - 높이 h-14(56px) → h-12(48px): 손가락으로 누르기 편한 최소 크기(44px)보다는 크게 유지
 *  - 글자 15px → 14px, 버튼 사이 간격 12px → 8px
 *  → 버튼 셋이 차지하는 높이(160px)가 예전 버튼 둘(124px)과 비슷합니다
 */
const BUTTON = `${RISE} flex h-12 items-center justify-center gap-2 rounded-full text-[14px] font-semibold transition hover:brightness-105 active:scale-[0.98]`;

export function LoginScreen({ inviteCode, inviteVillageName, next, error, notice }: LoginScreenProps) {
  const t = useMessages();
  // 로고 빛내기 신호: 배경 영상에서 트리 꼭대기 별이 뜰 때마다 1씩 올라갑니다(LogoGlow.tsx, 12.6).
  // 숫자가 바뀔 때마다 로고 뒤 금빛 번짐·작은 별 반짝임·금빛 줄기가 한 번씩 나옵니다. 0이면 아직 빛나지 않습니다
  const { count: logoGlow } = useLogoGlow();
  // 로그인 뒤 돌아갈 곳과 초대 코드를 주소 뒤(?next=...&invite=...)에 붙여 서버로 넘깁니다
  const params = new URLSearchParams();
  if (next) params.set("next", next);
  if (inviteCode) params.set("invite", inviteCode);
  const query = params.toString() ? `?${params.toString()}` : "";

  const message = noticeText(t, error, notice);

  return (
    // pointer-events-none: 배경은 구경만 하는 화면이라, 버튼만 누를 수 있게 켭니다
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between text-white">
      {/* 위·아래 그늘: 카드 상자 없이도 글자가 또렷하게 보이도록, 밤하늘색을 위아래에서 옅게 덮습니다 */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-[#0d1330]/80 via-[#0d1330]/35 to-transparent" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-[#0a0f28]/90 via-[#0a0f28]/45 to-transparent" />

      {/* ── 오른쪽 위: 언어 고르기 버튼(日本語 | 한국어 | English 세 칸, 작은 크기) ── 로그인 전에도 언어를 바꿀 수 있게 합니다 (11.27, 12.1 사용자 요청) */}
      {/* z-10: 아래 로고·안내 글자보다 위에 떠서, 펼친 목록이 가려지지 않게 합니다. safe-area: 휴대폰 위쪽 노치를 피합니다 */}
      {/* 자리를 잡는 상자(absolute)와 버튼(안에서 목록의 기준점이 되는 relative)을 나눕니다. 한 요소에 둘을 같이 쓰면 자리가 어긋납니다 */}
      <div className={`${RISE} pointer-events-auto absolute right-4 top-[max(0.75rem,env(safe-area-inset-top))] z-10`}>
        <LanguageButton />
      </div>

      {/* ── 위: 로고 ── */}
      <header className="relative flex flex-col items-center px-6 pt-[max(3.25rem,calc(env(safe-area-inset-top)+2rem))] text-center">
        {/* 작은 별: 트리 꼭대기 별(✦)과 같은 모양 */}
        <span aria-hidden="true" className={`${RISE} text-lg leading-none`} style={{ ...delay(0), color: TITLE_COLORS.gold }}>
          {/* 안쪽 span: 바깥은 "떠오르기" 움직임을 쓰고 있어서, 반짝임은 안쪽에 따로 겁니다.
              key가 바뀌면 React가 새로 그려서 움직임이 처음부터 다시 나옵니다 */}
          <span key={logoGlow} className={`inline-block ${logoGlow > 0 ? "motion-safe:animate-[logo-star-twinkle_1800ms_ease-out]" : ""}`}>
            ✦
          </span>
        </span>
        {/* 화면 읽기 도구는 h1을 "How's your Christmas" 한 문장으로 읽습니다 */}
        <h1 aria-label={t.appName} style={delay(120)} className={`${RISE} mt-3 flex flex-col items-center`}>
          <span aria-hidden="true" className="text-[11px] font-semibold uppercase tracking-[0.42em] text-white/80 [font-family:var(--font-sans)]">
            How&rsquo;s your
          </span>
          {/* relative: 아래 "빛 줄기" 글자를 이 글자 위에 정확히 겹쳐 놓는 기준점입니다 */}
          <span aria-hidden="true" className="relative mt-1">
            <span
              key={logoGlow}
              className={`${logoFont.className} block text-[3.5rem] leading-none sm:text-7xl ${logoGlow > 0 ? "motion-safe:animate-[logo-glow_1800ms_ease-out]" : ""}`}
              style={{ color: "#fffaf0", textShadow: "0 2px 24px rgba(255, 214, 140, 0.45), 0 1px 2px rgba(10, 15, 40, 0.6)" }}
            >
              Christmas
            </span>
            {/* 빛 줄기: 같은 글자를 한 번 더 겹쳐 쓰고, 글자 모양 안에만 금빛 띠를 칠합니다(bg-clip-text).
                띠가 왼쪽 → 오른쪽으로 한 번 지나가면 금박 글씨에 빛이 스치는 것처럼 보입니다.
                글자색은 투명이라 띠가 없는 곳에서는 아래 글자가 그대로 보입니다.
                신호(logoGlow)가 올 때만 그리고, key로 매번 처음부터 다시 움직입니다 */}
            {logoGlow > 0 && (
              <span
                key={`shine-${logoGlow}`}
                className={`${logoFont.className} pointer-events-none absolute inset-0 block bg-clip-text text-[3.5rem] leading-none text-transparent opacity-0 sm:text-7xl motion-safe:animate-[logo-shine_1300ms_ease-in-out_200ms_both]`}
                style={{
                  // 로고 글자가 거의 흰색이라 흰 빛은 티가 안 납니다 → 진한 금색 띠로 "금빛이 훑고 지나가는" 느낌을 냅니다
                  backgroundImage:
                    "linear-gradient(100deg, transparent 38%, rgba(255, 196, 92, 0.55) 45%, #ffc65c 50%, rgba(255, 196, 92, 0.55) 55%, transparent 62%)",
                  backgroundSize: "300% 100%",
                }}
              >
                Christmas
              </span>
            )}
          </span>
        </h1>
        {/* 한 줄 소개: 양옆의 가는 선은 장식입니다 */}
        <p style={delay(260)} className={`${RISE} mt-4 flex items-center gap-3 text-balance text-[13px] text-white/85`}>
          <span aria-hidden="true" className="h-px w-6 shrink-0 bg-white/35" />
          {t.tagline}
          <span aria-hidden="true" className="h-px w-6 shrink-0 bg-white/35" />
        </p>

        {inviteVillageName && (
          <p
              className={`${RISE} mt-5 rounded-full border px-5 py-2.5 text-sm font-semibold backdrop-blur-md`}
            style={{ ...delay(380), backgroundColor: TITLE_COLORS.glass, borderColor: `${TITLE_COLORS.gold}66`, color: TITLE_COLORS.gold }}
          >
            {t.invitedTo.replace("{name}", inviteVillageName)}
          </p>
        )}

        {/* 로그인 실패·취소, 주민이 아닌 마을 접근 같은 안내. role="alert": 화면 읽기 도구가 바로 읽어 줍니다 */}
        {message && (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-white/20 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-md"
            style={{ backgroundColor: TITLE_COLORS.glass }}
          >
            <Sentences text={message} />
          </p>
        )}
      </header>

      {/* ── 아래: 로그인 버튼 ── 흰 카드 없이 배경 위에 바로 올립니다 (참고: 동물의 숲·젤다의 타이틀 화면) */}
      <div className="pointer-events-auto relative mx-auto flex w-full max-w-xs flex-col gap-2 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* LINE: X·인스타·TikTok 안에서는 LINE 앱을 여는 LIFF 주소로 보냅니다 (LineLoginButton.tsx) */}
        <LineLoginButton
          query={query}
          className={`${BUTTON} shadow-[0_8px_24px_rgba(6,199,85,0.3),inset_0_1px_0_rgba(255,255,255,0.35)]`}
          style={{ ...delay(520), ...BRAND.line }}
        >
          <MessageCircle className="size-[18px]" aria-hidden="true" />
          {t.loginWithLine}
        </LineLoginButton>
        {/* 카카오: 휴대폰에서 카카오톡 앱으로 넘어가도록 카카오 스크립트로 시작합니다. 스크립트를 못 쓰면 LINE처럼 우리 서버의 시작 주소로 갑니다 */}
        <KakaoLoginButton
          query={query}
          className={`${BUTTON} shadow-[0_8px_24px_rgba(254,229,0,0.2),inset_0_1px_0_rgba(255,255,255,0.5)]`}
          style={{ ...delay(620), ...BRAND.kakao }}
        >
          <MessageCircle className="size-[18px]" aria-hidden="true" />
          {t.loginWithKakao}
        </KakaoLoginButton>
        {/* 구글: 앱 안의 브라우저에서는 구글이 로그인을 막아서, 바깥 브라우저로 열어 줍니다 (GoogleLoginButton.tsx) */}
        <GoogleLoginButton
          query={query}
          inAppHint={t.googleInAppHint}
          copyLabel={t.googleInAppCopy}
          copiedLabel={t.googleInAppCopied}
          className={`${BUTTON} border shadow-[0_8px_24px_rgba(0,0,0,0.25)] [font-family:Roboto,var(--font-sans)]`}
          style={{ ...delay(720), ...BRAND.google }}
        >
          {t.loginWithGoogle}
        </GoogleLoginButton>
        {/* 게임 타이틀 화면의 구석 글자(버전·저작권 표시)처럼 작고 흐리게 */}
        <p style={delay(860)} className={`${RISE} text-center text-[10px] uppercase tracking-[0.3em] text-white/45 [font-family:var(--font-sans)]`}>
          {t.appComingSoon}
        </p>
        {/* 공식 인스타그램 (12.3): 로그인 버튼보다 눈에 띄지 않게, 구석 글자처럼 작고 흐린 동그란 아이콘.
            size-11(44px): 아이콘은 작아도 손가락으로 누르기 편한 최소 크기는 지킵니다.
            aria-label: 글자 없는 아이콘이라, 화면 읽기 도구가 "공식 인스타그램"이라고 읽게 합니다 */}
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t.instagram}
          style={delay(960)}
          className={`${RISE} mx-auto -mt-1 flex size-11 items-center justify-center rounded-full text-white/55 transition hover:text-white/90 active:scale-90`}
        >
          <InstagramIcon className="size-[18px]" aria-hidden="true" />
        </a>
        {/* 이용약관·개인정보처리방침 (12.4): 구석 글자처럼 작고 흐리게 */}
        <LegalLinks style={delay(960)} className={`${RISE} -mt-2 text-white/55`} />
      </div>

    </div>
  );
}
