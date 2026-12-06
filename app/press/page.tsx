// 프레스킷(서비스 소개 자료) 페이지. 주소: /press  (?lang=ko 처럼 언어를 붙임, 없으면 일본어) (12.6)
// 크리에이터·매체에 보내는 메일에 이 주소 하나만 넣으면, 정보·영상·사진·로고를 한곳에서 보고 내려받을 수 있습니다.
// 💡 로그인하지 않아도 열립니다 (proxy.ts가 막는 주소가 아님).
//
// 구성은 게임 업계에서 널리 쓰는 presskit() 형식을 따랐습니다 (12.6 사용자 요청: "사람이 만든 것 같은 디자인")
//  - 왼쪽: 한눈에 보는 정보(출시·플랫폼·가격·문의 등)와 자료 전체 내려받기
//  - 오른쪽: 소개 → 특징 → 영상 → 이미지 → 로고 → 문의
// 광고 페이지처럼 꾸미지 않고, 기자·크리에이터가 필요한 사실과 파일을 빨리 찾는 "자료실"처럼 만듭니다.
//
// 파일은 public/press/ 에 있습니다
//  - trailer.mp4 / poster.jpg: 학생회 스토리 트레일러의 "자막 없는 판" (학교 이름 말풍선이 없어서 어느 언어에도 씀). 소리 없음
//  - village-1~4.jpg: 마을 풍경 사진 (웹용 1600px. 원본 2560×1440은 zip 안에)
//  - logo-transparent.png / logo-on-navy.jpg: 로고 (scripts/trailer/render-logo.cjs로 그린 4K 로고를 잘라 만듦)
//  - hows-your-christmas-presskit.zip: 위 파일 전체 (사진은 원본 크기)
//
// Next.js 16: searchParams는 Promise라서 await로 꺼내고, cacheComponents 모드라 그 부분만 <Suspense>로 감쌉니다.

import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/i18n/messages";
import { localeFromQuery } from "@/i18n/shareMetadata";

const CONTACT_EMAIL = "howsyourchristmas@gmail.com";
const ZIP = "/press/hows-your-christmas-presskit.zip";

/** 색: 마을의 밤하늘 남색을 글자색으로, 마을 우체통의 빨강을 링크색으로 씁니다 */
const C = {
  ink: "#1b2140",
  muted: "#5d6478",
  line: "#dfe2ea",
  panel: "#f3f4f8",
  postbox: "#b8322a",
};

type Fact = readonly [label: string, value: string];

type PressText = {
  pageTitle: string;
  heading: string;
  langName: string;
  facts: readonly Fact[];
  zip: string;
  zipNote: string;
  about: string;
  aboutBody: readonly string[];
  features: string;
  featureList: readonly string[];
  video: string;
  videoNote: string;
  videoDownload: string;
  images: string;
  imagesNote: string;
  logo: string;
  logoTransparent: string;
  logoNavy: string;
  contact: string;
  contactBody: string;
  website: string;
  email: string;
};

const TEXT: Record<Locale, PressText> = {
  ko: {
    pageTitle: "프레스킷",
    heading: "프레스킷",
    langName: "한국어",
    facts: [
      ["서비스명", "How's your Christmas"],
      ["운영", "How's your Christmas 팀"],
      ["출시", "2026년 12월"],
      ["플랫폼", "웹 브라우저 (iPhone, Android, PC)"],
      ["언어", "한국어, 일본어, 영어"],
      ["가격", "무료"],
      ["로그인", "카카오, LINE, Google"],
    ],
    zip: "자료 전체 내려받기 (zip, 8MB)",
    zipNote: "사진 원본, 영상, 로고가 들어 있습니다.",
    about: "소개",
    aboutBody: [
      "How's your Christmas는 친구나 연인과 함께 3D 크리스마스 마을을 만들고, 마을 안에서 편지를 주고받는 웹 서비스입니다.",
      "마을에 들어온 사람마다 집이 하나씩 생기고, 캐릭터로 마을을 걸어 다니며 상대의 집 앞 우체통에 편지를 넣습니다. 편지는 12월 25일까지 열어 볼 수 없습니다. 크리스마스 아침, 그동안 쌓인 편지를 한꺼번에 열어 보는 것이 이 서비스의 중심입니다.",
    ],
    features: "특징",
    featureList: [
      "최대 30명까지 함께 쓰는 3D 마을",
      "편지는 12월 25일에 열림",
      "편지가 쌓일수록 마을 트리와 각자의 집이 단계별로 꾸며짐",
      "캐릭터 꾸미기와 감정표현",
      "커플 마을 전용 질문 편지",
      "앱 설치 없이 휴대폰 브라우저에서 바로 이용",
    ],
    video: "영상",
    videoNote: "15초, 세로 9:16, 소리 없음",
    videoDownload: "MP4 내려받기 (720×1280)",
    images: "이미지",
    imagesNote: "누르면 큰 사진이 열립니다. 원본(2560×1440)은 zip에 들어 있습니다.",
    logo: "로고",
    logoTransparent: "투명 배경 PNG (밝은 글자)",
    logoNavy: "남색 배경 JPG",
    contact: "문의",
    contactBody: "취재, 소개, 제휴 문의는 메일로 보내 주세요.",
    website: "웹사이트",
    email: "메일",
  },
  ja: {
    pageTitle: "プレスキット",
    heading: "プレスキット",
    langName: "日本語",
    facts: [
      ["サービス名", "How's your Christmas"],
      ["運営", "How's your Christmas チーム"],
      ["リリース", "2026年12月"],
      ["対応環境", "Webブラウザ（iPhone、Android、PC）"],
      ["言語", "日本語、韓国語、英語"],
      ["価格", "無料"],
      ["ログイン", "LINE、Google、カカオ"],
    ],
    zip: "素材を一括ダウンロード（zip、8MB）",
    zipNote: "写真の原寸、動画、ロゴが入っています。",
    about: "概要",
    aboutBody: [
      "How's your Christmasは、友達や恋人と3Dのクリスマス村を作り、村の中で手紙を送り合うWebサービスです。",
      "村に入った人ごとに家が一軒建ち、キャラクターで村を歩いて相手の家の前のポストに手紙を入れます。手紙は12月25日まで開けられません。クリスマスの朝、それまでに届いた手紙をまとめて開封することがこのサービスの中心です。",
    ],
    features: "特徴",
    featureList: [
      "最大30人で使える3Dの村",
      "手紙は12月25日に開封",
      "手紙が届くほど、村のツリーとそれぞれの家が段階的に飾られる",
      "キャラクターの着せ替えと感情表現",
      "カップル村専用の質問の手紙",
      "アプリのインストール不要、スマホのブラウザですぐに利用可能",
    ],
    video: "動画",
    videoNote: "15秒、縦9:16、音声なし",
    videoDownload: "MP4をダウンロード（720×1280）",
    images: "画像",
    imagesNote: "クリックすると大きい画像が開きます。原寸（2560×1440）はzipに入っています。",
    logo: "ロゴ",
    logoTransparent: "透過PNG（明るい文字）",
    logoNavy: "紺色背景JPG",
    contact: "お問い合わせ",
    contactBody: "取材・紹介・提携のご相談はメールでご連絡ください。",
    website: "Webサイト",
    email: "メール",
  },
  en: {
    pageTitle: "Press kit",
    heading: "Press kit",
    langName: "English",
    facts: [
      ["Name", "How's your Christmas"],
      ["Made by", "The How's your Christmas team"],
      ["Release", "December 2026"],
      ["Platform", "Web browser (iPhone, Android, PC)"],
      ["Languages", "Japanese, Korean, English"],
      ["Price", "Free"],
      ["Sign-in", "LINE, Kakao, Google"],
    ],
    zip: "Download everything (zip, 8 MB)",
    zipNote: "Full-size images, video and logos.",
    about: "About",
    aboutBody: [
      "How's your Christmas is a web service where friends and couples build a 3D Christmas village together and exchange letters inside it.",
      "Everyone who joins gets a house. You walk your character around the village and drop letters into the mailbox in front of someone's house. Letters stay sealed until December 25, when everyone opens the letters they received.",
    ],
    features: "Features",
    featureList: [
      "A shared 3D village for up to 30 people",
      "Letters open on December 25",
      "The tree and each house get decorated as letters arrive",
      "Character customization and emotes",
      "Question letters for couple villages",
      "No app to install; runs in a mobile browser",
    ],
    video: "Video",
    videoNote: "15 seconds, vertical 9:16, no sound",
    videoDownload: "Download MP4 (720×1280)",
    images: "Images",
    imagesNote: "Click to open a larger image. Full-size originals (2560×1440) are in the zip.",
    logo: "Logo",
    logoTransparent: "Transparent PNG (light text)",
    logoNavy: "JPG on navy",
    contact: "Contact",
    contactBody: "For press, features or partnerships, please email us.",
    website: "Website",
    email: "Email",
  },
};

const PHOTOS = [1, 2, 3, 4].map((n) => `/press/village-${n}.jpg`);

export async function generateMetadata({ searchParams }: PageProps<"/press">): Promise<Metadata> {
  const locale = localeFromQuery((await searchParams).lang) ?? DEFAULT_LOCALE;
  const title = `How's your Christmas | ${TEXT[locale].pageTitle}`;
  return { title, description: TEXT[locale].aboutBody[0], openGraph: { title, images: [PHOTOS[0]] } };
}

/** 본문 링크 모양 (우체통 빨강 + 밑줄) */
const LINK = "underline decoration-1 underline-offset-[3px] hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t pt-8 first:border-t-0 first:pt-0" style={{ borderColor: C.line }}>
      <h2 id={id} className="text-xl font-bold">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function PressBody({ locale }: { locale: Locale }) {
  const t = TEXT[locale];
  return (
    <div lang={locale} className="min-h-dvh bg-white text-[15px] leading-[1.75]" style={{ color: C.ink }}>
      {/* 머리: 마을 사진 위에 실제 로고 */}
      <header className="relative h-[220px] overflow-hidden sm:h-[300px]" style={{ backgroundColor: "#121a3d" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 미리 줄여 둔 사진이라 그대로 씁니다 */}
        <img src={PHOTOS[2]} alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_70%] opacity-80" />
        {/* 로고가 사진 위에서도 읽히도록 아래쪽만 살짝 어둡게 */}
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#121a3d]/80 via-[#121a3d]/20 to-transparent" />
        <div className="relative mx-auto flex h-full max-w-5xl items-end px-6 pb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/press/logo-transparent.png" alt="How's your Christmas" className="w-[220px] sm:w-[300px]" />
        </div>
      </header>

      {/* 제목 줄 + 언어 바꾸기 */}
      <div className="border-b" style={{ borderColor: C.line }}>
        <div className="mx-auto flex max-w-5xl flex-wrap items-baseline justify-between gap-3 px-6 py-4">
          <h1 className="text-2xl font-bold">{t.heading}</h1>
          <nav aria-label="Language" className="flex gap-4 text-sm">
            {LOCALES.map((l) =>
              l === locale ? (
                <span key={l} aria-current="page" className="font-bold">
                  {TEXT[l].langName}
                </span>
              ) : (
                <a key={l} href={`/press?lang=${l}`} lang={l} className={LINK} style={{ color: C.muted }}>
                  {TEXT[l].langName}
                </a>
              ),
            )}
          </nav>
        </div>
      </div>

      <div className="mx-auto grid max-w-5xl gap-10 px-6 py-10 md:grid-cols-[250px_minmax(0,1fr)] md:gap-14">
        {/* 왼쪽: 한눈에 보는 정보 */}
        <aside className="self-start rounded-md p-5 text-sm" style={{ backgroundColor: C.panel }}>
          <dl className="space-y-3">
            {t.facts.map(([label, value]) => (
              <div key={label}>
                <dt className="font-bold">{label}</dt>
                <dd style={{ color: C.muted }}>{value}</dd>
              </div>
            ))}
            <div>
              <dt className="font-bold">{t.website}</dt>
              <dd>
                <a href={`/?lang=${locale}`} className={LINK} style={{ color: C.postbox }}>
                  howsyourchristmas.com
                </a>
              </dd>
            </div>
            <div>
              <dt className="font-bold">{t.email}</dt>
              <dd className="break-all">
                <a href={`mailto:${CONTACT_EMAIL}`} className={LINK} style={{ color: C.postbox }}>
                  {CONTACT_EMAIL}
                </a>
              </dd>
            </div>
          </dl>
          <div className="mt-6 border-t pt-5" style={{ borderColor: C.line }}>
            <a
              href={ZIP}
              download
              className="block rounded-md px-3 py-2.5 text-center font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ backgroundColor: C.postbox }}
            >
              {t.zip}
            </a>
            <p className="mt-2 text-xs leading-relaxed" style={{ color: C.muted }}>
              {t.zipNote}
            </p>
          </div>
        </aside>

        {/* 오른쪽: 본문 */}
        <main className="max-w-[640px] space-y-10">
          <Section id="about" title={t.about}>
            <div className="space-y-4">
              {t.aboutBody.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </Section>

          <Section id="features" title={t.features}>
            <ul className="list-disc space-y-1.5 pl-5 marker:text-[#b8322a]">
              {t.featureList.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </Section>

          <Section id="video" title={t.video}>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
              <video
                src="/press/trailer.mp4"
                poster="/press/poster.jpg"
                controls
                muted
                playsInline
                preload="metadata"
                className="w-[240px] rounded-md bg-black"
              />
              <div className="text-sm">
                <p style={{ color: C.muted }}>{t.videoNote}</p>
                <a href="/press/trailer.mp4" download="hows-your-christmas-trailer.mp4" className={`${LINK} mt-1 inline-block`} style={{ color: C.postbox }}>
                  {t.videoDownload}
                </a>
              </div>
            </div>
          </Section>

          <Section id="images" title={t.images}>
            <p className="text-sm" style={{ color: C.muted }}>
              {t.imagesNote}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {PHOTOS.map((src, i) => (
                <a key={src} href={src} target="_blank" rel="noreferrer" className="block focus-visible:outline-2 focus-visible:outline-offset-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`${t.images} ${i + 1}`} loading="lazy" className="aspect-video w-full rounded-sm object-cover" />
                </a>
              ))}
            </div>
          </Section>

          <Section id="logo" title={t.logo}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/press/logo-on-navy.jpg" alt="How's your Christmas" loading="lazy" className="w-full max-w-[420px] rounded-sm" />
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <a href="/press/logo-transparent.png" download className={LINK} style={{ color: C.postbox }}>
                  {t.logoTransparent}
                </a>
              </li>
              <li>
                <a href="/press/logo-on-navy.jpg" download className={LINK} style={{ color: C.postbox }}>
                  {t.logoNavy}
                </a>
              </li>
            </ul>
          </Section>

          <Section id="contact" title={t.contact}>
            <p>{t.contactBody}</p>
            <p className="mt-2">
              <a href={`mailto:${CONTACT_EMAIL}`} className={LINK} style={{ color: C.postbox }}>
                {CONTACT_EMAIL}
              </a>
            </p>
          </Section>
        </main>
      </div>

      <footer className="border-t" style={{ borderColor: C.line }}>
        <p className="mx-auto max-w-5xl px-6 py-6 text-xs" style={{ color: C.muted }}>
          © 2026 How&rsquo;s your Christmas
        </p>
      </footer>
    </div>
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
