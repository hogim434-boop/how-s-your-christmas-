"use client";

// 로그인 화면의 내용입니다. (F010 로그인, F012 초대 링크)
// 12.7: 광고 등으로 처음 온 사람에게는 「村を作る」(로그인 없이 마을 만들기 시작, app/start)를 크게,
//       이미 가입한 사람용 「ログイン」은 작게 보여 줍니다. 초대 링크로 온 사람은 로그인 버튼을 바로 보여 줍니다.
//       로그인 버튼은 화면 언어에 맞는 큰 버튼 하나 + 「他の方法でログイン」 (components/auth/LoginButtons.tsx)
// 버튼을 누르면 진짜 LINE·카카오 로그인이 시작됩니다. (로드맵 Task 007)
//  - LINE: 미리 받아 둔 LINE 로그인 주소로 바로 이동(못 받았으면 /auth/line/start) → LINE 앱·로그인 화면 → /auth/line/callback (12.6)
//  - 카카오: /auth/kakao/start → 카카오 로그인 화면 → /auth/kakao/callback (11.27: LINE처럼 우리 서버가 직접 통신)
//  - 구글: /auth/google/start → 구글 로그인 화면 → /auth/google/callback (12.1, 같은 직접 통신 방식)
//  로그인이 끝나면 서버가 알맞은 화면(가려던 곳·초대받은 마을·내 마을·마을 만들기)으로 보내 줍니다.

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { DM_Serif_Display } from "next/font/google";
import { LanguageButton } from "@/components/LanguageButton";
import { InstagramIcon } from "@/components/ui/InstagramIcon";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { INSTAGRAM_URL } from "@/lib/links";
import { recordStartStep } from "@/lib/start/funnelLog";
import { currentInAppSource } from "@/lib/browser/inApp";
import { daysUntilChristmas } from "@/lib/village/dday";
import { FIRST_LINE } from "@/lib/landing/scenes";
import { LoginButtons } from "./LoginButtons";
import { LoginSheet } from "./LoginSheet";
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

/** 눈송이가 떨어지기 시작하는 자리(버튼 너비 %)와 시작 시각(초): 4초에 한 바퀴, 1초 남짓마다 하나씩 */
const SNOWFLAKES = [
  { left: 22, delay: 0 },
  { left: 58, delay: 1.4 },
  { left: 81, delay: 2.6 },
  { left: 40, delay: 3.3 },
];

/** 「村を作る」 버튼 위에 쌓인 눈 + 가끔 떨어지는 눈송이 (12.10 B안).
 *  눈 모양은 그림(SVG) 한 장이라 가볍고, "동작 줄이기"를 켠 사람에게는 눈송이가 떨어지지 않습니다(motion-safe) */
function ButtonSnow() {
  return (
    <>
      {/* 쌓인 눈: 버튼 윗변을 따라 덮이고 몇 군데 아래로 살짝 흘러내린 모양 */}
      <svg
        aria-hidden="true"
        viewBox="0 0 314 22"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-1.5 -top-[9px] h-[22px] w-[calc(100%-12px)]"
        style={{ filter: "drop-shadow(0 2px 2px rgba(40, 10, 20, 0.35))" }}
      >
        <path
          d="M24 10 C40 0 274 0 290 10 C300 14 304 18 296 18 C290 18 288 14 282 15 C276 16 278 22 270 22 C262 22 264 15 256 15 L190 15 C184 15 184 20 178 20 C172 20 172 15 166 15 L100 15 C94 15 94 21 87 21 C80 21 81 15 74 15 L40 15 C34 15 32 19 24 18 C14 17 14 14 24 10 Z"
          fill="#fbfdff"
        />
      </svg>
      {/* 눈 끝에서 톡 떨어지는 눈송이 */}
      {SNOWFLAKES.map((flake) => (
        <span
          key={flake.left}
          aria-hidden="true"
          className="pointer-events-none absolute top-2 size-[5px] rounded-full bg-white opacity-0 motion-safe:animate-[cta-snowflake_4s_linear_infinite]"
          style={{ left: `${flake.left}%`, animationDelay: `${flake.delay}s` }}
        />
      ))}
    </>
  );
}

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

/** 안내 종류 → 보여 줄 문구 (옷 입히기 → 로그인 흐름의 로그인 단계에서도 씁니다, 12.9) */
export function noticeText(t: Messages, error?: AuthError, notice?: Notice): string | null {
  if (error === "cancelled") return t.loginCancelled;
  if (error === "state_mismatch") return t.loginStateMismatch;
  if (error === "config") return t.loginConfigError;
  if (error === "failed") return t.loginFailed;
  if (notice === "not_resident") return t.notResidentNotice;
  return null;
}

/** 이번 페이지 열림에서 첫 화면 기록을 이미 보냈는지. 기본 화면(fallback)과 진짜 화면이 차례로 떠도 한 번만 보냅니다 */
let landingLogged = false;

export function LoginScreen({ inviteCode, inviteVillageName, next, error, notice }: LoginScreenProps) {
  const t = useMessages();
  // 로고 빛내기 신호: 배경 영상에서 트리 꼭대기 별이 뜰 때마다 1씩 올라갑니다(LogoGlow.tsx, 12.6).
  // 숫자가 바뀔 때마다 로고 뒤 금빛 번짐·작은 별 반짝임·금빛 줄기가 한 번씩 나옵니다. 0이면 아직 빛나지 않습니다
  // scene: 배경 영상의 지금 장면 번호(12.8). 영상이 재생 전이면 null → 첫 장면에 맞는 첫째 줄을 보여 줍니다
  const { count: logoGlow, scene } = useLogoGlow();
  // 로그인 뒤 돌아갈 곳과 초대 코드를 주소 뒤(?next=...&invite=...)에 붙여 서버로 넘깁니다
  const params = new URLSearchParams();
  if (next) params.set("next", next);
  if (inviteCode) params.set("invite", inviteCode);
  const query = params.toString() ? `?${params.toString()}` : "";

  const message = noticeText(t, error, notice);

  // 로그인 버튼을 바로 보여 줄 사람: 초대 링크로 왔거나, 로그인이 필요한 화면에서 튕겨 왔거나, 로그인 안내가 있을 때.
  // 그 밖의 사람(광고 등으로 처음 온 사람)에게는 「村を作る」를 크게 보여 줍니다 (12.7)
  const loginMode = Boolean(inviteCode || next || error || notice);
  // 등장 움직임은 로그인 모드에서만 씁니다 (12.8).
  // 💡 처음 온 사람은 2.5초 안에 누를지 정합니다. 그런데 이 화면은 "임시 화면 → 진짜 화면"으로 한 번 바뀌면서
  //    움직임이 처음부터 다시 시작되어, 버튼이 완전히 보이기까지 1.4초를 더 기다려야 했습니다.
  //    그래서 처음 온 사람 화면에서는 로고·버튼이 처음부터 그 자리에 바로 보이게 합니다.
  const rise = loginMode ? RISE : "";
  const [showLogin, setShowLogin] = useState(false);
  // 로그인 창 닫기 (창 안에서 효과의 의존값으로 쓰여서, 매번 새로 만들지 않게 useCallback)
  const closeLogin = useCallback(() => setShowLogin(false), []);
  // 크리스마스까지 남은 날 (12.25 당일·이후는 null → 숨김).
  // 💡 서버와 휴대폰의 날짜가 자정 근처에서 다를 수 있어서, 화면이 뜬 뒤 휴대폰 시각으로 계산합니다
  // undefined = 아직 계산 전(자리만 잡아 둠), null = 12.25 이후라 숨김
  const [daysLeft, setDaysLeft] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    const { days, isDDay } = daysUntilChristmas(new Date());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 휴대폰 시계(바깥 값)를 읽어 한 번 맞추는 효과입니다
    setDaysLeft(isDDay ? null : days);
  }, []);
  // 첫 화면을 봤다는 기록 (만들기 흐름의 첫 단계, 12.7). detail: 어느 앱 안에서 열었는지 (x·instagram·tiktok, 보통 브라우저는 web)
  // 💡 주소도 한 번 더 봅니다: 값을 읽기 전 잠깐 보이는 기본 화면(page.tsx의 fallback)에서 초대 방문이 섞여 기록되지 않게
  useEffect(() => {
    if (loginMode || landingLogged || /[?&](invite|next|error|notice)=/.test(window.location.search)) return;
    landingLogged = true;
    recordStartStep("landing_view", currentInAppSource() ?? "web");
  }, [loginMode]);

  return (
    // pointer-events-none: 배경은 구경만 하는 화면이라, 버튼만 누를 수 있게 켭니다
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between text-white">
      {/* 위·아래 그늘: 카드 상자 없이도 글자가 또렷하게 보이도록, 밤하늘색을 위아래에서 옅게 덮습니다 */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-[#0d1330]/80 via-[#0d1330]/35 to-transparent" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-[#0a0f28]/90 via-[#0a0f28]/45 to-transparent" />

      {/* 12.7 D안: 화면 가운데를 둥글게 비우고 가장자리를 어둡게 (게임 타이틀 화면처럼 로고·큰 버튼으로 시선이 모이게) */}
      {!loginMode && (
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: "radial-gradient(120% 70% at 50% 40%, rgba(10,15,40,0) 0%, rgba(10,15,40,0.3) 55%, rgba(10,15,40,0.85) 100%)" }}
        />
      )}

      {/* ── 오른쪽 위: 언어 고르기(日本語 | 한국어 | English 세 칸이 늘 보임) ── 12.8: 「ログイン」은 큰 버튼 아래로 옮겼습니다 */}
      {/* z-10: 아래 로고보다 위에 뜹니다. safe-area: 휴대폰 위쪽 노치를 피합니다 */}
      <div className={`${rise} pointer-events-auto absolute right-4 top-[max(0.75rem,env(safe-area-inset-top))] z-10`}>
        <LanguageButton />
      </div>

      {/* ── 위: 로고 ── */}
      <header
        className={`relative flex flex-col items-center px-6 text-center ${loginMode ? "pt-[max(3.25rem,calc(env(safe-area-inset-top)+2rem))]" : "pt-[26dvh]"}`}
      >
        {/* 작은 별: 트리 꼭대기 별(✦)과 같은 모양 */}
        <span aria-hidden="true" className={`${rise} text-lg leading-none`} style={{ ...delay(0), color: TITLE_COLORS.gold }}>
          {/* 안쪽 span: 바깥은 "떠오르기" 움직임을 쓰고 있어서, 반짝임은 안쪽에 따로 겁니다.
              key가 바뀌면 React가 새로 그려서 움직임이 처음부터 다시 나옵니다 */}
          <span key={logoGlow} className={`inline-block ${logoGlow > 0 ? "motion-safe:animate-[logo-star-twinkle_1800ms_ease-out]" : ""}`}>
            ✦
          </span>
        </span>
        {/* 화면 읽기 도구는 h1을 "How's your Christmas" 한 문장으로 읽습니다 */}
        <h1 aria-label={t.appName} style={delay(120)} className={`${rise} mt-3 flex flex-col items-center`}>
          <span aria-hidden="true" className="text-[11px] font-semibold uppercase tracking-[0.42em] text-white/80 [font-family:var(--font-sans)]">
            How&rsquo;s your
          </span>
          {/* relative: 아래 "빛 줄기" 글자를 이 글자 위에 정확히 겹쳐 놓는 기준점입니다 */}
          <span aria-hidden="true" className="relative mt-1">
            <span
              key={logoGlow}
              className={`${logoFont.className} block leading-none ${loginMode ? "text-[3.5rem] sm:text-7xl" : "text-[4.5rem] sm:text-8xl"} ${logoGlow > 0 ? "motion-safe:animate-[logo-glow_1800ms_ease-out]" : ""}`}
              style={{ color: "#fffaf0", textShadow: "0 0 40px rgba(255, 214, 140, 0.55), 0 1px 2px rgba(10, 15, 40, 0.6)" }}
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
                className={`${logoFont.className} pointer-events-none absolute inset-0 block bg-clip-text leading-none text-transparent opacity-0 ${loginMode ? "text-[3.5rem] sm:text-7xl" : "text-[4.5rem] sm:text-8xl"} motion-safe:animate-[logo-shine_1300ms_ease-in-out_200ms_both]`}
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
        {/* 한 줄 소개: 양옆의 가는 선은 장식입니다. 12.7 D안: 처음 온 사람 화면에서는 빼고 로고·큰 버튼만 둡니다 */}
        {loginMode && <p style={delay(260)} className={`${rise} mt-4 flex items-center gap-3 text-balance text-[13px] text-white/85`}>
          <span aria-hidden="true" className="h-px w-6 shrink-0 bg-white/35" />
          {t.tagline}
          <span aria-hidden="true" className="h-px w-6 shrink-0 bg-white/35" />
        </p>}

        {/* 12.8: 처음 온 사람 화면의 한 줄 설명. 배경 영상 장면에 맞춰 바뀝니다 (lib/landing/scenes.ts).
            화면에는 늘 한 줄만 보입니다. key가 바뀌면 새로 그려져서 살짝 떠오르며 바뀝니다.
            aria-live="off": 계속 바뀌는 글이라 화면 읽기 도구가 매번 읽지 않게 합니다 */}
        {!loginMode && (
          <p aria-live="off" className="mt-4 flex h-6 items-center justify-center text-balance text-[15px] font-semibold text-white [text-shadow:0_1px_8px_rgba(10,15,40,0.85)]">
            {/* 떠오르는 효과는 영상 장면이 실제로 바뀐 뒤(scene에 값이 들어온 뒤)에만 씁니다.
                처음 줄에도 효과를 주면, 임시 화면이 진짜 화면으로 바뀌는 순간 효과가 다시 시작되어 깜빡여 보입니다 (12.8) */}
            <span key={scene ?? FIRST_LINE} className={scene === null ? "" : "motion-safe:animate-[scene-line_450ms_ease-out_both]"}>
              {t.landingScenes[scene ?? FIRST_LINE]}
            </span>
          </p>
        )}

        {inviteVillageName && (
          <p
              className={`${rise} mt-5 rounded-full border px-5 py-2.5 text-sm font-semibold backdrop-blur-md`}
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

      {/* ── 아래: 버튼 ── 흰 카드 없이 배경 위에 바로 올립니다 (참고: 동물의 숲·젤다의 타이틀 화면) */}
      <div className="pointer-events-auto relative mx-auto flex w-full max-w-sm flex-col gap-2 px-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {loginMode ? (
          // 초대 링크·로그인이 필요한 곳에서 온 사람: 로그인 버튼(언어별 큰 버튼 하나 + 「他の方法でログイン」)
          <div className={rise} style={delay(520)}>
            <LoginButtons query={query} />
          </div>
        ) : (
          <>
            {/* 큰 버튼 하나. 로그인 없이 마을 만들기를 시작합니다 (누구와 → 옷 입히기 → 로그인, app/start)
                12.8 버튼 D안 「크리스마스 레드」: 짙은 와인색 단색 + 크림색 글자 (금빛 그러데이션·번짐은 촌스러워서 뺌).
                💡 조사: 속이 꽉 찬 단색 버튼이 테두리·유리 버튼보다 잘 눌리고(CXL), 남색 밤 영상의 반대색인 빨강이 눈에 띕니다 */}
            {/* 12.10 B안 「눈 쌓인 버튼」: 버튼 위에 눈이 소복이 쌓이고 가끔 눈송이가 떨어집니다.
                "눌러!" 하고 재촉하는 표시(손가락·테두리 물결) 대신 버튼 자체를 크리스마스 장식처럼 보이게 해서 눈이 가게 합니다.
                떠오르기 움직임(rise)은 눈과 버튼이 함께 올라오도록 바깥 상자에 겁니다 */}
            <div className={`${rise} relative`} style={delay(520)}>
              <Link
                href="/start"
                onClick={() => recordStartStep("start_tap")}
                className="flex h-[58px] items-center justify-center rounded-full text-[17px] font-bold tracking-[0.06em] transition hover:brightness-110 active:scale-[0.98]"
                style={{
                  backgroundColor: "#9e1f2c",
                  color: "#fff4e4",
                  border: "1px solid rgba(255, 214, 170, 0.35)",
                  // 위쪽 얇은 빛(입체감) + 아래 그림자(영상 위에 떠 보이게)
                  boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 10px 28px rgba(60, 6, 12, 0.5)",
                }}
              >
                {t.startCta}
              </Link>
              <ButtonSnow />
            </div>
            {/* 크리스마스까지 남은 날 (편지가 열리는 진짜 마감): 버튼 아래 작은 금빛 글자. 12.25 당일부터는 숨깁니다 */}
            {/* 💡 계산 전에도 같은 높이(h-4)의 빈 줄을 두어, 날짜가 나중에 나타나며 큰 버튼을 위로 밀지 않게 합니다
                (화면은 아래쪽에 붙어 있어서, 아래에 줄이 생기면 버튼이 올라갑니다. 누르려는 순간 버튼이 움직이면 안 됩니다) */}
            {daysLeft !== null && (
              <p style={{ ...delay(620), color: `${TITLE_COLORS.gold}d9` }} className={`${rise} mt-1.5 h-4 text-center text-[11px] font-semibold tracking-[0.08em]`}>
                {daysLeft === undefined ? "" : daysLeft === 1 ? t.landingDaysLeftOne : t.landingDaysLeft.replace("{days}", String(daysLeft))}
              </p>
            )}
            {/* 이미 가입한 사람(새 폰·다른 브라우저)이 들어오는 길 (12.8: Duolingo처럼 큰 버튼 바로 아래 작은 글자).
                누르면 아래에서 로그인 창이 올라옵니다 (LoginSheet) */}
            <p style={delay(700)} className={`${rise} mt-1 flex items-center justify-center gap-1 text-[12px] text-white/60`}>
              {t.haveAccount}
              <button
                type="button"
                onClick={() => {
                  setShowLogin(true);
                  recordStartStep("login_open");
                }}
                className="min-h-11 px-1 font-semibold text-white/90 underline underline-offset-4 transition hover:text-white"
              >
                {t.loginLink}
              </button>
            </p>
          </>
        )}
        {/* 공식 인스타그램 (12.3): 로그인 버튼보다 눈에 띄지 않게, 구석 글자처럼 작고 흐린 동그란 아이콘.
            size-11(44px): 아이콘은 작아도 손가락으로 누르기 편한 최소 크기는 지킵니다.
            aria-label: 글자 없는 아이콘이라, 화면 읽기 도구가 "공식 인스타그램"이라고 읽게 합니다 */}
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t.instagram}
          style={delay(960)}
          className={`${rise} mx-auto -mt-1 flex size-11 items-center justify-center rounded-full text-white/55 transition hover:text-white/90 active:scale-90`}
        >
          <InstagramIcon className="size-[18px]" aria-hidden="true" />
        </a>
        {/* 이용약관·개인정보처리방침 (12.4): 구석 글자처럼 작고 흐리게 */}
        <LegalLinks style={delay(960)} className={`${rise} -mt-2 text-white/55`} />
      </div>

      {/* 아래에서 올라오는 로그인 창 (12.8) */}
      <LoginSheet open={showLogin} onClose={closeLogin} query={query} />

    </div>
  );
}
