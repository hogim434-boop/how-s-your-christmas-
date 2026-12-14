// 서비스 소개 페이지(프레스킷). 주소: /press  (?lang=ko 처럼 언어를 붙임, 없으면 일본어) (12.6)
// 크리에이터·매체에 보내는 메일에 이 주소 하나만 넣으면, 영상·사진·설명을 한곳에서 볼 수 있습니다.
// 💡 로그인하지 않아도 열립니다 (proxy.ts가 막는 주소가 아님).
//
// 영상·사진은 public/press/ 에 있습니다
//  - trailer.mp4: 학생회 스토리 트레일러의 "자막 없는 판" (학교 이름 말풍선이 없어서 어느 언어에도 씀). 소리 없음
//  - scene-1~6.jpg: 마을 풍경 사진 (4:5, 1080×1350). 화면 글자가 없어서 모든 언어에 씀 (12.11)
//  - screen-ko-1~4.jpg / screen-ja-1~4.jpg: 꾸미기·편지 쓰기·트리 장식·펫 고르기 화면 (9:16, 1080×1920).
//    원본: ~/Documents/HowsYourChristmas_자료/8_홍보_소스_트렌드계정용 (일본어판은 그 안의 日本語版 폴더) (12.11)
//  - hero·eve·morning-wide/tall.webp: 화면을 가득 채우는 장면 (가로 2560×1440 / 세로 1080×2200) (12.13)
//    eve와 morning은 같은 카메라 자리에서 찍어 딱 겹칩니다 → 스크롤하면 밤이 아침으로 바뀜 (DawnScene.tsx)
//    카메라 자리 [위치]→[바라보는 점]: hero-wide [4,8,33]→[-9,7.5,0], hero-tall [0,10,54]→[0,20,0],
//    eve·morning-wide [0,9,34]→[0,7.5,0], eve·morning-tall [0,9,38]→[0,13.5,0] (/village/demo?n=20&level=10&ghosts=12&guest=mix)
//  💡 사진을 누르면 원본 크기로 열려서, 매체가 그대로 저장해 쓸 수 있습니다
//
// Next.js 16: searchParams는 Promise라서 await로 꺼내고, cacheComponents 모드라 그 부분만 <Suspense>로 감쌉니다.

import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { DM_Serif_Display } from "next/font/google";
import { DEFAULT_LOCALE, htmlLang, type Locale } from "@/i18n/messages";
import { localeFromQuery } from "@/i18n/shareMetadata";
import { DawnScene } from "./DawnScene";
import "./press.css";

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
  zh: {
    title: "服务介绍",
    tagline: "和朋友、另一半一起打造的3D圣诞小镇",
    lead: "把信投进彼此的信箱，12月25日一起拆开。",
    features: [
      ["信在25日开启", "圣诞节前悄悄写好，当天一起拆开。"],
      ["和另一半互答问题", "想着对方作答，25日一起看两个人的回答。"],
      ["信越多，小镇越漂亮", "圣诞树和小屋会一步步被装饰起来。"],
      ["无需安装，免费使用", "用 Google、LINE 或 Kakao 马上开始。"],
    ],
    gallery: "小镇风景",
    screens: "界面预览",
    cta: "立即创建小镇",
    contactTitle: "联系我们",
    contactBody: "采访与合作咨询",
  },
  "zh-TW": {
    title: "服務介紹",
    tagline: "和朋友、另一半一起打造的3D聖誕小鎮",
    lead: "把信投進彼此的信箱，12月25日一起拆開。",
    features: [
      ["信在25日開啟", "聖誕節前偷偷寫好，當天一起拆開。"],
      ["和另一半互答問題", "想著對方作答，25日一起看兩個人的回答。"],
      ["信越多，小鎮越漂亮", "聖誕樹和小屋會一步步裝飾起來。"],
      ["不用安裝，免費使用", "用 LINE、Google 或 Kakao 馬上開始。"],
    ],
    gallery: "小鎮風景",
    screens: "畫面預覽",
    cta: "立即建立小鎮",
    contactTitle: "聯絡我們",
    contactBody: "採訪與合作洽詢",
  },
};

/** 마을 풍경 사진 (모든 언어 공통) */
const PHOTOS = [1, 2, 3, 4, 5, 6].map((n) => `/press/scene-${n}.jpg`);
/** 화면 사진: 화면 글자가 그 언어로 된 판. 영어판은 아직 없어서 화면 사진 묶음을 보여 주지 않습니다 */
const SCREENS: Partial<Record<Locale, string[]>> = {
  ko: [1, 2, 3, 4].map((n) => `/press/screen-ko-${n}.jpg`),
  ja: [1, 2, 3, 4].map((n) => `/press/screen-ja-${n}.jpg`),
};

// 휴대폰 브라우저 위쪽 막대를 첫 화면의 밤하늘 색으로
export const viewport: Viewport = { themeColor: "#00082a" };

export async function generateMetadata({ searchParams }: PageProps<"/press">): Promise<Metadata> {
  const locale = localeFromQuery((await searchParams).lang) ?? DEFAULT_LOCALE;
  const t = TEXT[locale];
  return {
    title: `How's your Christmas | ${t.title}`,
    description: t.tagline,
    openGraph: { title: `How's your Christmas | ${t.title}`, description: t.tagline, images: [PHOTOS[0]] },
  };
}

/** 사진 한 장: 누르면 원본 크기로 새 탭에서 엽니다. shape는 사진 비율(4:5 또는 9:16) */
function PressPhoto({ src, alt, shape }: { src: string; alt: string; shape: "portrait" | "phone" }) {
  return (
    <a href={src} target="_blank" rel="noopener" className={`press-photo press-${shape}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 매체가 원본 그대로 저장할 수 있도록 이미지 최적화를 거치지 않습니다 */}
      <img src={src} alt={alt} loading="lazy" />
    </a>
  );
}

function PressBody({ locale }: { locale: Locale }) {
  const t = TEXT[locale];
  const startHref = `/?lang=${locale}`;
  const screens = SCREENS[locale];
  // 기능 4개를 이야기 순서대로 나눠 씁니다 (TEXT의 순서: 25일 개봉, 커플 질문지, 마을 꾸미기, 무료)
  const [openOn25, couple, decorate, free] = t.features;
  return (
    <main lang={htmlLang(locale)} className="press-page">
      {/* 1. 이브 밤: 화면을 가득 채운 마을 */}
      <section className="press-hero">
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet="/press/hero-tall.webp" />
          <img src="/press/hero-wide.webp" alt="" fetchPriority="high" className="press-scene" />
        </picture>
        <div className="press-wrap press-hero-text">
          <h1 className="press-logo">
            <span className="press-logo-small">How&rsquo;s your</span>{" "}
            <span className={`${logoFont.className} press-logo-big`}>Christmas</span>
          </h1>
          <p className="press-tagline">{t.tagline}</p>
          <p className="press-lead">{t.lead}</p>
          <a href={startHref} className="press-button">
            {t.cta}
          </a>
        </div>
      </section>

      {/* 2. 크리스마스를 기다리는 동안 */}
      <section className="press-eve">
        <div className="press-wrap press-pair">
          <figure>
            <PressPhoto src={PHOTOS[2]} alt={decorate[0]} shape="portrait" />
            <figcaption>
              <h2 className="press-heading">{decorate[0]}</h2>
              <p>{decorate[1]}</p>
            </figcaption>
          </figure>
          <figure>
            <PressPhoto src={PHOTOS[3]} alt={couple[0]} shape="portrait" />
            <figcaption>
              <h2 className="press-heading">{couple[0]}</h2>
              <p>{couple[1]}</p>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* 3. 스크롤하면 밤이 25일 아침으로 */}
      <DawnScene title={openOn25[0]} body={openOn25[1]} />

      {/* 4. 25일 아침 */}
      <div className="press-day">
        <section className="press-wrap press-gallery">
          <h2 className="press-heading">{t.gallery}</h2>
          <div className="press-contact">
            {/* 세로 영상: 소리 없음, 자동 반복 (휴대폰에서도 바로 재생되도록 muted + playsInline) */}
            <div className="press-film">
              <video src="/press/trailer.mp4" poster="/press/poster.jpg" aria-label={t.gallery} autoPlay muted loop playsInline preload="metadata" />
            </div>
            <div className="press-four">
              {[PHOTOS[0], PHOTOS[1], PHOTOS[4], PHOTOS[5]].map((src, i) => (
                <PressPhoto key={src} src={src} alt={`${t.gallery} ${i + 1}`} shape="portrait" />
              ))}
            </div>
          </div>
        </section>

        {/* 화면 사진 (그 언어 판이 있을 때만) */}
        {screens && (
          <section className="press-wrap press-screens">
            <h2 className="press-heading">{t.screens}</h2>
            <div className="press-screen-row">
              {screens.map((src, i) => (
                <PressPhoto key={src} src={src} alt={`${t.screens} ${i + 1}`} shape="phone" />
              ))}
            </div>
          </section>
        )}

        {/* 시작하기 + 문의 */}
        <section className="press-wrap press-end">
          <div>
            <h2 className="press-end-title">{free[0]}</h2>
            <p>{free[1]}</p>
            <a href={startHref} className="press-button">
              {t.cta}
            </a>
          </div>
          <address className="press-contact-info">
            <h2>{t.contactTitle}</h2>
            <p>{t.contactBody}</p>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            <a href={startHref}>howsyourchristmas.com</a>
          </address>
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
