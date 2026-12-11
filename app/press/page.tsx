// 서비스 소개 페이지(프레스킷). 주소: /press  (?lang=ko 처럼 언어를 붙임, 없으면 일본어) (12.6)
// 크리에이터·매체에 보내는 메일에 이 주소 하나만 넣으면, 영상·사진·설명을 한곳에서 볼 수 있습니다.
// 💡 로그인하지 않아도 열립니다 (proxy.ts가 막는 주소가 아님).
//
// 영상·사진은 public/press/ 에 있습니다
//  - trailer.mp4: 학생회 스토리 트레일러의 "자막 없는 판" (학교 이름 말풍선이 없어서 어느 언어에도 씀). 소리 없음
//  - scene-1~6.jpg: 마을 풍경 사진 (4:5, 1080×1350). 화면 글자가 없어서 모든 언어에 씀 (12.11)
//  - screen-ko-1~4.jpg / screen-ja-1~4.jpg: 꾸미기·편지 쓰기·트리 장식·펫 고르기 화면 (9:16, 1080×1920).
//    원본: ~/Documents/HowsYourChristmas_자료/8_홍보_소스_트렌드계정용 (일본어판은 그 안의 日本語版 폴더) (12.11)
//  💡 사진을 누르면 원본 크기로 열려서, 매체가 그대로 저장해 쓸 수 있습니다
//
// Next.js 16: searchParams는 Promise라서 await로 꺼내고, cacheComponents 모드라 그 부분만 <Suspense>로 감쌉니다.

import { Suspense } from "react";
import type { Metadata } from "next";
import { DM_Serif_Display } from "next/font/google";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/messages";
import { localeFromQuery } from "@/i18n/shareMetadata";

const logoFont = DM_Serif_Display({ weight: "400", style: "italic", subsets: ["latin"], display: "swap" });

/** 문의 메일 */
const CONTACT_EMAIL = "howsyourchristmas@gmail.com";

type PressText = {
  title: string;
  tagline: string;
  lead: string;
  features: readonly (readonly [string, string])[];
  gallery: string;
  /** 화면 사진 묶음 제목 */
  screens: string;
  cta: string;
  contactTitle: string;
  contactBody: string;
};

const TEXT: Record<Locale, PressText> = {
  ko: {
    title: "서비스 소개",
    tagline: "연인·친구와 만드는 3D 크리스마스 마을",
    lead: "서로의 우체통에 편지를 넣고, 12월 25일에 함께 열어 봐요.",
    features: [
      ["편지는 25일에 열려요", "크리스마스까지 몰래 쓰고, 그날 함께 열어요."],
      ["연인과는 질문지에 답해요", "서로를 떠올리며 답하고, 25일에 둘의 답을 확인해요."],
      ["편지가 쌓이면 마을이 꾸며져요", "트리와 집이 단계별로 화려해져요."],
      ["설치 없이 무료", "카카오·LINE·Google로 바로 시작해요."],
    ],
    gallery: "마을 둘러보기",
    screens: "화면 미리보기",
    cta: "지금 마을 만들기",
    contactTitle: "문의",
    contactBody: "취재·제휴 문의",
  },
  ja: {
    title: "サービス紹介",
    tagline: "友達・恋人と作る3Dのクリスマス村",
    lead: "お互いのポストに手紙を入れて、12月25日に一緒に開けよう。",
    features: [
      ["手紙は25日に開封", "クリスマスまで内緒で書いて、当日一緒に開けます。"],
      ["恋人とは質問に答え合う", "相手を思い浮かべて答え、25日に二人の答えを確認します。"],
      ["手紙が届くほど村が華やかに", "ツリーと家が段階的に飾られていきます。"],
      ["インストール不要・無料", "LINE・Googleですぐに始められます。"],
    ],
    gallery: "村の様子",
    screens: "画面イメージ",
    cta: "今すぐ村を作る",
    contactTitle: "お問い合わせ",
    contactBody: "取材・提携のご相談",
  },
  en: {
    title: "About",
    tagline: "A 3D Christmas village with friends and loved ones",
    lead: "Drop letters in each other's mailboxes and open them together on December 25.",
    features: [
      ["Letters open on the 25th", "Write in secret until Christmas, then open them together."],
      ["Couples answer questions", "Answer questions about each other and see both answers on the 25th."],
      ["Letters decorate the village", "The tree and houses get brighter step by step."],
      ["Free, no install", "Start right away with LINE, Kakao or Google."],
    ],
    gallery: "Inside the village",
    screens: "Screens",
    cta: "Create your village",
    contactTitle: "Contact",
    contactBody: "Press and partnerships",
  },
};

/** 마을 풍경 사진 (모든 언어 공통) */
const PHOTOS = [1, 2, 3, 4, 5, 6].map((n) => `/press/scene-${n}.jpg`);
/** 화면 사진: 화면 글자가 그 언어로 된 판. 영어판은 아직 없어서 화면 사진 묶음을 보여 주지 않습니다 */
const SCREENS: Partial<Record<Locale, string[]>> = {
  ko: [1, 2, 3, 4].map((n) => `/press/screen-ko-${n}.jpg`),
  ja: [1, 2, 3, 4].map((n) => `/press/screen-ja-${n}.jpg`),
};

export async function generateMetadata({ searchParams }: PageProps<"/press">): Promise<Metadata> {
  const locale = localeFromQuery((await searchParams).lang) ?? DEFAULT_LOCALE;
  const t = TEXT[locale];
  return {
    title: `How's your Christmas | ${t.title}`,
    description: t.tagline,
    openGraph: { title: `How's your Christmas | ${t.title}`, description: t.tagline, images: [PHOTOS[0]] },
  };
}

/** 사진 한 장: 원래 비율 그대로 보여 주고, 누르면 원본 크기로 새 탭에서 엽니다 */
function PressPhoto({ src, aspect }: { src: string; aspect: string }) {
  return (
    <a href={src} target="_blank" rel="noopener" className="block overflow-hidden rounded-2xl border border-white/10">
      {/* eslint-disable-next-line @next/next/no-img-element -- 매체가 원본 그대로 저장할 수 있도록 이미지 최적화를 거치지 않습니다 */}
      <img src={src} alt="" loading="lazy" className={`${aspect} w-full object-cover transition hover:scale-[1.02]`} />
    </a>
  );
}

function PressBody({ locale }: { locale: Locale }) {
  const t = TEXT[locale];
  const startHref = `/?lang=${locale}`;
  const screens = SCREENS[locale];
  return (
    <main
      lang={locale}
      className="min-h-dvh text-white"
      style={{ background: "radial-gradient(120% 80% at 50% 0%, #1f2a5c 0%, #121a3d 55%, #0b1129 100%)" }}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-16 px-6 pb-20 pt-14 sm:pt-20">
        {/* 위: 로고 + 한 줄 소개 + 영상 */}
        <section className="grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex flex-col items-center text-center md:items-start md:text-left">
            <span aria-hidden="true" className="text-lg leading-none text-[#f6d27a]">
              ✦
            </span>
            <h1 className="mt-3 flex flex-col items-center md:items-start">
              <span className="text-[11px] font-semibold uppercase tracking-[0.42em] text-white/80">How&rsquo;s your</span>
              <span
                className={`${logoFont.className} mt-1 block text-[3.25rem] leading-none sm:text-7xl`}
                style={{ color: "#fffaf0", textShadow: "0 2px 24px rgba(255, 214, 140, 0.45)" }}
              >
                Christmas
              </span>
            </h1>
            <p className="mt-6 text-lg font-semibold sm:text-xl">{t.tagline}</p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/75 sm:text-base">{t.lead}</p>
            <a
              href={startHref}
              className="mt-8 rounded-full bg-[#f6d27a] px-7 py-3 text-sm font-bold text-[#1a1f3d] shadow-[0_8px_24px_rgba(246,210,122,0.3)] transition hover:brightness-105 active:scale-[0.98]"
            >
              {t.cta}
            </a>
          </div>
          {/* 세로 영상: 소리 없음, 자동 반복 (휴대폰에서도 바로 재생되도록 muted + playsInline) */}
          <div className="mx-auto w-full max-w-[320px] overflow-hidden rounded-[28px] border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
            <video
              src="/press/trailer.mp4"
              poster="/press/poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              className="block aspect-[9/16] w-full object-cover"
            />
          </div>
        </section>

        {/* 기능 */}
        <section className="grid gap-4 sm:grid-cols-2">
          {t.features.map(([title, body]) => (
            <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
              <h2 className="text-base font-bold text-[#f6d27a]">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-white/75">{body}</p>
            </div>
          ))}
        </section>

        {/* 사진 */}
        <section>
          <h2 className="text-center text-lg font-bold">{t.gallery}</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
            {PHOTOS.map((src) => (
              <PressPhoto key={src} src={src} aspect="aspect-[4/5]" />
            ))}
          </div>
        </section>

        {/* 화면 사진 (그 언어 판이 있을 때만) */}
        {screens && (
          <section>
            <h2 className="text-center text-lg font-bold">{t.screens}</h2>
            <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
              {screens.map((src) => (
                <PressPhoto key={src} src={src} aspect="aspect-[9/16]" />
              ))}
            </div>
          </section>
        )}

        {/* 문의 */}
        <section className="flex flex-col items-center text-center">
          <h2 className="text-lg font-bold">{t.contactTitle}</h2>
          <p className="mt-2 text-sm text-white/75">{t.contactBody}</p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="mt-3 text-base font-semibold text-[#f6d27a] underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
          <a href={startHref} className="mt-8 text-sm text-white/60 underline underline-offset-4">
            howsyourchristmas.com
          </a>
        </section>
      </div>
    </main>
  );
}

async function Content({ searchParams }: PageProps<"/press">) {
  const locale = localeFromQuery((await searchParams).lang) ?? DEFAULT_LOCALE;
  return <PressBody locale={locale} />;
}

export default function PressPage(props: PageProps<"/press">) {
  return (
    <Suspense fallback={<PressBody locale={DEFAULT_LOCALE} />}>
      <Content {...props} />
    </Suspense>
  );
}
