"use client";

// 이용약관(/terms)·개인정보처리방침(/privacy)·문의하기(/contact) 페이지가 함께 쓰는 화면입니다. (12.4, 같은 날 2차 디자인)
//
// 💡 두 가지 모양이 있습니다
//  - 문의하기(LegalShell): 하늘색 바탕·앱 글꼴, 위에 붙는 막대(내리면 작은 제목). 보낸 뒤 "보냄" 우체국 소인
//  - 이용약관·개인정보처리방침(LegalDocPage): 다른 앱 약관 화면처럼 흰 바탕·기본 글꼴의 차분한 문서 (12.4 3차, 사용자 요청 "살짝 진지한 느낌")
// 💡 3D 없이 글자만 있는 가벼운 화면이라 인스타 앱 안 브라우저에서도 빨리 뜹니다.

import { useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp, ChevronLeft } from "lucide-react";
import { LocaleContext } from "@/i18n/LocaleContext";
import { docLocale, legalDate, legalDocs, legalUi, type LegalDoc } from "@/i18n/legal";
import { CONTACT_PATH, CREDITS, OPERATOR, POLICY_UPDATED, PRIVACY_PATH, TERMS_PATH, TOKUSHOHO_PATH } from "@/lib/legal";

export type LegalKind = "terms" | "privacy" | "contact";

/** 이 화면들의 색 (앱의 남색 잉크·하늘 바탕과 같은 계열) */
export const LEGAL_COLORS = {
  /** 글자·소인 잉크 */
  ink: "#232b52",
  /** 흐린 글자 */
  muted: "#6d7388",
  /** 페이지 바탕 (마을 하늘색) */
  sky: "#eaf3fc",
  /** 종이 */
  paper: "#fdfdff",
  /** 옅은 칸 바탕 */
  tint: "#f1f4fa",
  /** 고른 것·오류 (홀리 빨강) */
  holly: "#c8324a",
  /** 가는 선 */
  line: "#e3e7f0",
} as const;

/** 지금 화면 언어 (LocaleProvider가 정해 줌) */
export function useLegalLocale() {
  return useContext(LocaleContext);
}

/** 화면을 조금이라도 내렸는지 (위 막대에 작은 제목·그림자를 보여 줄 때) */
function useScrolled(threshold: number): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return scrolled;
}

/**
 * 우체국 소인 모양의 날짜 도장. 편지 서비스라서 "마지막 수정일"(·"보냄")을 소인처럼 찍어 보여 줍니다.
 * stamp: true면 한 번 쾅 찍히는 움직임 (움직임 줄이기 설정이면 움직이지 않음, globals와 같은 motion-safe)
 */
export function Postmark({ top, bottom, stamp = false, size = 92 }: { top: string; bottom: string; stamp?: boolean; size?: number }) {
  return (
    <div
      className={`relative shrink-0 ${stamp ? "motion-safe:animate-[postmark_520ms_cubic-bezier(.2,1.4,.4,1)_both]" : ""}`}
      style={{ width: size * 1.55, height: size, color: LEGAL_COLORS.ink }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 155 100" className="absolute inset-0 size-full -rotate-[8deg] opacity-80">
        {/* 바깥·안쪽 둥근 테두리 */}
        <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <circle cx="50" cy="50" r="36" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2.5 2.5" />
        {/* 소인 옆 물결선 (우표를 지우는 줄) */}
        {[34, 44, 54, 64].map((y) => (
          <path key={y} d={`M98 ${y} q7 -5 14 0 t14 0 t14 0 t14 0`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        ))}
      </svg>
      {/* 도장 안 글자: 위 작은 글자 + 가운데 날짜 */}
      <div
        className="absolute flex -rotate-[8deg] flex-col items-center justify-center text-center leading-tight opacity-85"
        style={{ left: 0, top: 0, width: size, height: size }}
      >
        <span className="text-[10px] font-semibold">{top}</span>
        <span className="text-[13px] font-bold tabular-nums tracking-tight">{bottom}</span>
      </div>
    </div>
  );
}

/** 뒤로 가기: 앱 안에서 넘어왔으면 그 화면으로, 링크로 바로 열었으면 첫 화면으로 */
function BackButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 active:bg-black/5"
      style={{ outlineColor: LEGAL_COLORS.ink }}
      aria-label={label}
    >
      <ChevronLeft className="size-6" aria-hidden="true" />
    </button>
  );
}

/**
 * 페이지 틀: 위에 붙는 막대(뒤로 가기 + 내리면 작은 제목) · 큰 제목 · 내용 · 아래 링크
 * aside: 큰 제목 오른쪽에 둘 것 (소인 등)
 */
export function LegalShell({
  kind,
  title,
  subtitle,
  aside,
  children,
  footer = true,
  bottomBar = false,
}: {
  kind: LegalKind;
  title: string;
  subtitle?: string;
  aside?: ReactNode;
  children: ReactNode;
  /** 아래쪽 다른 문서 링크를 보여 줄지 (문의 폼은 아래에 붙은 보내기 버튼이 있어 위치만 다르게) */
  footer?: boolean;
  /** 화면 아래에 붙은 막대(문의 보내기 버튼)가 있으면, 마지막 내용이 가려지지 않게 아래 여백을 더 둡니다 */
  bottomBar?: boolean;
}) {
  const ui = legalUi(useLegalLocale());
  const scrolled = useScrolled(56);
  const links: { kind: LegalKind; href: string; label: string }[] = [
    { kind: "terms", href: TERMS_PATH, label: ui.terms },
    { kind: "privacy", href: PRIVACY_PATH, label: ui.privacy },
    { kind: "contact", href: CONTACT_PATH, label: ui.contact },
  ];
  return (
    <div className="min-h-dvh w-full" style={{ backgroundColor: LEGAL_COLORS.sky, color: LEGAL_COLORS.ink }}>
      {/* 위에 붙는 막대: 내리면 흰 유리처럼 흐려지고 작은 제목이 나타납니다 */}
      <div
        className="sticky top-0 z-20 transition-[background-color,box-shadow] duration-200"
        style={{
          backgroundColor: scrolled ? "rgba(253,253,255,0.86)" : "transparent",
          boxShadow: scrolled ? `0 1px 0 ${LEGAL_COLORS.line}` : "none",
          backdropFilter: scrolled ? "blur(14px)" : undefined,
          WebkitBackdropFilter: scrolled ? "blur(14px)" : undefined,
        }}
      >
        <div className="mx-auto flex h-14 max-w-xl items-center gap-1 px-4 pt-[env(safe-area-inset-top)]">
          <BackButton label={ui.back} />
          <p
            className="min-w-0 flex-1 truncate text-[15px] font-bold transition-opacity duration-200"
            style={{ opacity: scrolled ? 1 : 0 }}
            aria-hidden={!scrolled}
          >
            {title}
          </p>
        </div>
      </div>

      <main className={`mx-auto flex w-full max-w-xl flex-col gap-5 px-4 ${bottomBar ? "pb-44" : "pb-10"}`}>
        {/* 큰 제목 */}
        <header className="flex items-end justify-between gap-3 px-1 pt-1">
          <div className="min-w-0">
            <h1 className="text-[26px] font-bold leading-tight tracking-tight">{title}</h1>
            {subtitle && (
              <p className="mt-2 text-sm leading-relaxed" style={{ color: LEGAL_COLORS.muted }}>
                {subtitle}
              </p>
            )}
          </div>
          {aside}
        </header>

        {children}

        {footer && (
          <nav className="flex flex-wrap items-center justify-center gap-x-1 pt-2 text-xs" style={{ color: LEGAL_COLORS.muted }}>
            {links
              .filter((l) => l.kind !== kind)
              .map((l) => (
                <Link key={l.kind} href={l.href} className="flex min-h-11 items-center px-3 underline-offset-2 hover:underline">
                  {l.label}
                </Link>
              ))}
          </nav>
        )}
      </main>
    </div>
  );
}

/**
 * 이용약관·개인정보처리방침 페이지 (12.4 3차 디자인: "다른 앱들처럼 살짝 진지한 느낌")
 * 💡 일반 앱 약관 화면의 공통 모양: 흰 바탕 · 시스템 기본 글꼴 · 밑줄 탭 · 시행일 · 회색 목차 상자 · 조항 · 부칙 · 운영자 정보 표
 *    (둥근 앱 글꼴·소인·색 카드처럼 가벼워 보이는 장식은 이 두 페이지에서는 쓰지 않습니다. 문의하기 화면은 그대로)
 */

/** 약관 글자: 휴대폰 기본 글꼴 (아이폰: 히라기노·애플 SD 고딕, 안드로이드: Noto) — 다른 앱 약관 화면과 같은 느낌 */
const DOC_FONT =
  '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Apple SD Gothic Neo", "Noto Sans JP", "Noto Sans KR", "Malgun Gothic", "Yu Gothic", sans-serif';

/** 약관 화면 색: 흰 바탕 + 짙은 회색 글자 */
const DOC = {
  text: "#1f2330",
  body: "#474c5c",
  muted: "#8a8f9e",
  line: "#e9ebf0",
  box: "#f6f7f9",
} as const;

/** 위 막대 + 밑줄 탭 (이용약관 | 개인정보처리방침). replace: 뒤로 가기를 누르면 두 문서를 오가지 않고 원래 화면으로 */
function DocHeader({ kind, title }: { kind: "terms" | "privacy"; title: string }) {
  const ui = legalUi(useLegalLocale());
  const tabs = [
    { kind: "terms", href: TERMS_PATH, label: ui.terms },
    { kind: "privacy", href: PRIVACY_PATH, label: ui.privacy },
  ] as const;
  return (
    <div className="sticky top-0 z-20 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur" style={{ borderBottom: `1px solid ${DOC.line}` }}>
      <div className="relative mx-auto flex h-12 max-w-2xl items-center px-3">
        <BackButton label={ui.back} />
        {/* 가운데 제목 */}
        <p className="pointer-events-none absolute inset-x-14 truncate text-center text-[16px] font-semibold">{title}</p>
      </div>
      <nav className="mx-auto flex max-w-2xl px-4">
        {tabs.map((t) => {
          const on = t.kind === kind;
          return (
            <Link
              key={t.kind}
              href={t.href}
              replace
              aria-current={on ? "page" : undefined}
              className="relative flex min-h-11 flex-1 items-center justify-center text-[14px] transition-colors"
              style={{ color: on ? DOC.text : DOC.muted, fontWeight: on ? 600 : 400 }}
            >
              {t.label}
              {/* 지금 탭 밑줄 */}
              {on && <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full" style={{ backgroundColor: DOC.text }} aria-hidden="true" />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** 목차: 회색 상자에 항상 펼쳐 둠. 누르면 그 조항으로 이동 */
function Toc({ doc }: { doc: LegalDoc }) {
  const ui = legalUi(useLegalLocale());
  return (
    <nav className="mt-6 rounded-lg px-4 py-3.5" style={{ backgroundColor: DOC.box }} aria-label={ui.toc}>
      <p className="mb-1.5 text-[13px] font-semibold">{ui.toc}</p>
      <ol className="flex flex-col">
        {doc.sections.map((s, i) => (
          <li key={s.heading}>
            <a href={`#section-${i}`} className="flex min-h-9 items-center text-[13.5px] underline-offset-2 hover:underline" style={{ color: DOC.body }}>
              {s.heading}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** 조항들 */
function DocBody({ doc }: { doc: LegalDoc }) {
  return (
    <div className="text-[14.5px] leading-[1.8]" style={{ color: DOC.body }}>
      {doc.sections.map((section, i) => (
        // scroll-mt: 목차로 이동했을 때 위 막대(제목+탭)에 가리지 않게
        <section key={section.heading} id={`section-${i}`} className="mt-9 scroll-mt-28">
          <h2 className="mb-2 text-[15.5px] font-semibold leading-snug" style={{ color: DOC.text }}>
            {section.heading}
          </h2>
          <div className="flex flex-col gap-2">
            {section.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {section.items && (
              <ul className="flex flex-col gap-1.5">
                {section.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden="true">-</span>
                    <span className="min-w-0">
                      <Linkified text={item} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

/**
 * 문의처 줄의 "/contact"·메일 주소를 누를 수 있는 링크로 바꿔 그립니다
 * (그 밖의 글자는 그대로. 일본어 줄바꿈 표시가 섞여 있어도 찾도록 표시를 빼고 비교합니다)
 */
function Linkified({ text }: { text: string }) {
  const plain = text.replaceAll("\u200B", "");
  const email = OPERATOR.email.trim();
  for (const [needle, href] of [
    [CONTACT_PATH, CONTACT_PATH],
    [email, `mailto:${email}`],
  ] as const) {
    if (!needle || !plain.endsWith(needle)) continue;
    return (
      <>
        {plain.slice(0, plain.length - needle.length)}
        <a href={href} className="underline underline-offset-2" style={{ color: DOC.text }}>
          {needle}
        </a>
      </>
    );
  }
  return <>{text}</>;
}

/** 운영자 정보: 표처럼 이름표 | 값 */
function OperatorInfo() {
  const locale = useLegalLocale();
  const ui = legalUi(locale);
  const rows = [
    { label: ui.operatorName, value: OPERATOR.businessName },
    // 공동 대표는 그 언어에 이름이 있을 때만 (지금은 한국어·일본어)
    ...(OPERATOR.operatorLead[docLocale(locale)] ? [{ label: ui.operatorLead, value: OPERATOR.operatorLead[docLocale(locale)] }] : []),
    { label: ui.operatorRep, value: OPERATOR.representative[docLocale(locale)] },
  ];
  return (
    <section className="mt-12" aria-labelledby="legal-operator">
      <h2 id="legal-operator" className="mb-3 text-[15.5px] font-semibold">
        {ui.operatorTitle}
      </h2>
      <dl className="text-[14px]" style={{ borderTop: `1px solid ${DOC.line}` }}>
        {rows.map((r) => (
          <div key={r.label} className="flex gap-4 py-3" style={{ borderBottom: `1px solid ${DOC.line}` }}>
            <dt className="w-20 shrink-0" style={{ color: DOC.muted }}>
              {r.label}
            </dt>
            <dd className="min-w-0">{r.value}</dd>
          </div>
        ))}
        <div className="flex gap-4 py-3" style={{ borderBottom: `1px solid ${DOC.line}` }}>
          <dt className="w-20 shrink-0" style={{ color: DOC.muted }}>
            {ui.operatorEmail}
          </dt>
          <dd className="min-w-0 break-all">
            <a href={`mailto:${OPERATOR.email}`} className="underline underline-offset-2">
              {OPERATOR.email}
            </a>
          </dd>
        </div>
      </dl>
    </section>
  );
}

/** 사용한 공개 소재 (CC BY 등은 만든 사람·라이선스·바꾼 점 표시가 사용 조건입니다) */
function Credits() {
  const locale = useLegalLocale();
  const ui = legalUi(locale);
  return (
    <section className="mt-12" aria-labelledby="legal-credits">
      <h2 id="legal-credits" className="text-[15.5px] font-semibold">
        {ui.creditsHeading}
      </h2>
      <p className="mt-1 text-[13px]" style={{ color: DOC.muted }}>
        {ui.creditsIntro}
      </p>
      <ul className="mt-3 text-[13.5px] leading-relaxed" style={{ borderTop: `1px solid ${DOC.line}` }}>
        {CREDITS.map((c) => (
          <li key={c.title} className="py-3" style={{ borderBottom: `1px solid ${DOC.line}` }}>
            <p>
              {/* target="_blank" + rel: 새 탭에서 열고, 열린 페이지가 우리 페이지를 건드리지 못하게 */}
              <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline-offset-2 hover:underline">
                {c.title}
              </a>{" "}
              <span style={{ color: DOC.muted }}>by {c.author} — </span>
              <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {c.license}
              </a>
            </p>
            <p className="text-[12.5px]" style={{ color: DOC.muted }}>
              {c.usedFor[docLocale(locale)]}
              {c.changes && <> / {ui.creditChanges.replace("{changes}", c.changes[docLocale(locale)])}</>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 많이 내렸을 때 나타나는 "맨 위로" 버튼 (흰 동그라미 + 테두리, 눈에 덜 띄게) */
function BackToTop() {
  const ui = legalUi(useLegalLocale());
  const show = useScrolled(900);
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label={ui.backToTop}
      className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-20 flex size-11 items-center justify-center rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.08)] transition-[opacity,transform] duration-200"
      style={{ border: `1px solid ${DOC.line}`, color: DOC.text, opacity: show ? 1 : 0, transform: show ? "none" : "translateY(10px)", pointerEvents: show ? "auto" : "none" }}
      tabIndex={show ? 0 : -1}
    >
      <ArrowUp className="size-5" aria-hidden="true" />
    </button>
  );
}

/** 이용약관·개인정보처리방침 페이지 내용 */
export function LegalDocPage({ kind }: { kind: "terms" | "privacy" }) {
  const locale = useLegalLocale();
  const ui = legalUi(locale);
  const doc = legalDocs(locale)[kind];
  const date = legalDate(POLICY_UPDATED, locale);
  return (
    <div className="min-h-dvh w-full bg-white" style={{ color: DOC.text, fontFamily: DOC_FONT }}>
      <DocHeader kind={kind} title={doc.title} />
      <main className="mx-auto w-full max-w-2xl px-5 pb-16 pt-7">
        <h1 className="text-[22px] font-bold leading-snug tracking-tight">{doc.title}</h1>
        <p className="mt-1.5 text-[13px]" style={{ color: DOC.muted }}>
          {ui.effective.replace("{date}", date)}
        </p>
        <p className="mt-6 text-[14.5px] leading-[1.8]" style={{ color: DOC.body }}>
          {doc.intro}
        </p>
        <Toc doc={doc} />
        <DocBody doc={doc} />
        {/* 부칙: 시행일 */}
        <p className="mt-10 text-[14px]" style={{ color: DOC.body }}>
          {(kind === "terms" ? ui.enforceTerms : ui.enforcePrivacy).replace("{date}", date)}
        </p>
        <OperatorInfo />
        {kind === "terms" && <Credits />}
        <nav className="mt-12 flex flex-wrap justify-center text-[13px]" style={{ color: DOC.muted }}>
          <Link href={CONTACT_PATH} className="flex min-h-11 items-center px-3 underline underline-offset-2">
            {ui.contact}
          </Link>
          {/* 특정상거래법 표기 (12.9, 유료 편지지 판매 준비) */}
          <Link href={TOKUSHOHO_PATH} className="flex min-h-11 items-center px-3 underline underline-offset-2">
            {ui.tokushoho}
          </Link>
        </nav>
      </main>
      <BackToTop />
    </div>
  );
}
