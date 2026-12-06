// 서비스 소개 페이지(프레스킷). 주소: /press  (?lang=ko 처럼 언어를 붙임, 없으면 일본어) (12.6)
// 크리에이터·매체에 보내는 메일에 이 주소 하나만 넣으면, 영상·사진·설명을 한곳에서 볼 수 있습니다.
// 💡 로그인하지 않아도 열립니다 (proxy.ts가 막는 주소가 아님).
//
// 영상·사진은 public/press/ 에 있습니다
//  - trailer.mp4: 학생회 스토리 트레일러의 "자막 없는 판" (학교 이름 말풍선이 없어서 어느 언어에도 씀). 소리 없음
//  - village-1~4.jpg: 마을 풍경 사진 (x-photos-v3)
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
  cta: string;
  contactTitle: string;
  contactBody: string;
};

const TEXT: Record<Locale, PressText> = {
  ko: {
    title: "서비스 소개",
    tagline: "연인·친구와 함께 만드는 3D 크리스마스 마을",
    lead: "마을을 걸어 다니며 서로의 집 우체통에 편지를 넣고, 12월 25일에 함께 열어 봅니다.",
    features: [
      ["3D 마을을 함께 만들어요", "캐릭터를 꾸미고, 마을을 걸어 다니며 친구와 인사를 나눠요."],
      ["편지는 25일에 열려요", "크리스마스까지 몰래 써 둔 편지를 25일에 함께 열어 봐요."],
      ["편지가 쌓이면 마을이 꾸며져요", "편지를 주고받을수록 트리와 집이 단계별로 화려해져요."],
      ["설치 없이 무료", "앱 설치 없이 카카오·LINE·Google 로그인으로 바로 시작해요."],
    ],
    gallery: "마을 둘러보기",
    cta: "지금 마을 만들기",
    contactTitle: "문의",
    contactBody: "취재·제휴 문의는 아래 메일로 연락 주세요.",
  },
  ja: {
    title: "サービス紹介",
    tagline: "友達・恋人と作る3Dのクリスマス村",
    lead: "村を歩いてお互いの家のポストに手紙を入れ、12月25日に一緒に開封します。",
    features: [
      ["3Dの村を一緒に作る", "キャラクターを着せ替えて、村を歩きながら友達と挨拶できます。"],
      ["手紙は25日に開封", "クリスマスまで内緒で書いた手紙を、25日に一緒に開けます。"],
      ["手紙が届くほど村が華やかに", "手紙を送り合うほど、ツリーや家が段階的に飾られていきます。"],
      ["インストール不要・無料", "アプリのインストール不要。LINE・Googleですぐに始められます。"],
    ],
    gallery: "村の様子",
    cta: "今すぐ村を作る",
    contactTitle: "お問い合わせ",
    contactBody: "取材・提携のご相談は下記メールまでご連絡ください。",
  },
  en: {
    title: "About",
    tagline: "A 3D Christmas village you build with friends and loved ones",
    lead: "Walk around the village, drop letters in each other's mailboxes, and open them together on December 25.",
    features: [
      ["Build a 3D village together", "Dress up your character and walk around the village with friends."],
      ["Letters open on the 25th", "Letters written in secret until Christmas open together on December 25."],
      ["Letters decorate the village", "The more letters you exchange, the brighter the tree and houses become."],
      ["Free, no install", "No app to install. Start right away with LINE, Kakao or Google."],
    ],
    gallery: "Inside the village",
    cta: "Create your village",
    contactTitle: "Contact",
    contactBody: "For press and partnership inquiries, please email us.",
  },
};

const PHOTOS = [1, 2, 3, 4].map((n) => `/press/village-${n}.jpg`);

export async function generateMetadata({ searchParams }: PageProps<"/press">): Promise<Metadata> {
  const locale = localeFromQuery((await searchParams).lang) ?? DEFAULT_LOCALE;
  const t = TEXT[locale];
  return {
    title: `How's your Christmas | ${t.title}`,
    description: t.tagline,
    openGraph: { title: `How's your Christmas | ${t.title}`, description: t.tagline, images: [PHOTOS[0]] },
  };
}

function PressBody({ locale }: { locale: Locale }) {
  const t = TEXT[locale];
  const startHref = `/?lang=${locale}`;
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
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {PHOTOS.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element -- 이미 웹용 크기로 줄여 둔 사진이라 그대로 씁니다
              <img key={src} src={src} alt="" loading="lazy" className="aspect-video w-full rounded-2xl object-cover" />
            ))}
          </div>
        </section>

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
