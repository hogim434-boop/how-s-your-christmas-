"use client";

// 이용약관(/terms)·개인정보처리방침(/privacy)·문의하기(/contact) 페이지가 함께 쓰는 화면 틀입니다. (12.4)
//  - 위: 뒤로 가기 버튼 + 제목
//  - 가운데: 문서 본문(섹션) 또는 문의 폼(children)
//  - 아래: 다른 문서로 가는 링크
// 💡 3D 없이 글자만 있는 가벼운 화면이라 인스타 앱 안 브라우저에서도 빨리 뜹니다.

import { useContext, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { LocaleContext } from "@/i18n/LocaleContext";
import { legalDocs, legalUi, type LegalDoc } from "@/i18n/legal";
import { CONTACT_PATH, CREDITS, OPERATOR, POLICY_UPDATED, PRIVACY_PATH, TERMS_PATH } from "@/lib/legal";
import { UI_COLORS, VILLAGE_COLORS } from "@/lib/village/theme";

export type LegalKind = "terms" | "privacy" | "contact";

/** 지금 화면 언어 (LocaleProvider가 정해 줌) */
export function useLegalLocale() {
  return useContext(LocaleContext);
}

/** 뒤로 가기: 앱 안에서 넘어왔으면 그 화면으로, 링크로 바로 열었으면 첫 화면으로 */
function BackButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full transition active:bg-black/5"
      aria-label={label}
    >
      <ChevronLeft className="size-6" aria-hidden="true" />
    </button>
  );
}

/** 페이지 틀: 뒤로 가기·제목·내용·아래 링크 */
export function LegalShell({ kind, title, children }: { kind: LegalKind; title: string; children: ReactNode }) {
  const ui = legalUi(useLegalLocale());
  const links: { kind: LegalKind; href: string; label: string }[] = [
    { kind: "terms", href: TERMS_PATH, label: ui.terms },
    { kind: "privacy", href: PRIVACY_PATH, label: ui.privacy },
    { kind: "contact", href: CONTACT_PATH, label: ui.contact },
  ];
  return (
    <main className="flex min-h-dvh w-full justify-center px-4 py-5" style={{ backgroundColor: VILLAGE_COLORS.sky, color: UI_COLORS.navy }}>
      <div className="flex w-full max-w-xl flex-col gap-4">
        <header className="flex items-center gap-1">
          <BackButton label={ui.back} />
          <h1 className="min-w-0 flex-1 truncate text-xl font-bold tracking-tight">{title}</h1>
        </header>
        <div className="rounded-[28px] bg-white px-5 py-6 shadow-[0_12px_48px_rgba(20,26,54,0.10)]">{children}</div>
        {/* 다른 문서로: 지금 페이지는 빼고 보여 줍니다 */}
        <nav className="flex flex-wrap items-center justify-center gap-x-1 pb-4 text-xs" style={{ color: UI_COLORS.muted }}>
          {links
            .filter((l) => l.kind !== kind)
            .map((l) => (
              <Link key={l.kind} href={l.href} className="flex min-h-11 items-center px-3 underline-offset-2 hover:underline">
                {l.label}
              </Link>
            ))}
        </nav>
      </div>
    </main>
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
        <Link href={href} className="underline underline-offset-2">
          {needle}
        </Link>
      </>
    );
  }
  return <>{text}</>;
}

/** 문서 본문: 머리말 + 섹션들 */
function DocBody({ doc, updated }: { doc: LegalDoc; updated: string }) {
  return (
    <article className="flex flex-col gap-6 text-[15px] leading-relaxed">
      <div className="flex flex-col gap-2">
        <p className="text-xs" style={{ color: UI_COLORS.muted }}>
          {updated}
        </p>
        <p>{doc.intro}</p>
      </div>
      {doc.sections.map((section) => (
        <section key={section.heading} className="flex flex-col gap-2">
          <h2 className="text-base font-bold">{section.heading}</h2>
          {section.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {section.items && (
            <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-[#a9aec0]">
              {section.items.map((item) => (
                <li key={item}>
                  <Linkified text={item} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  );
}

/** 사용한 공개 소재 목록 (CC BY 등은 만든 사람·라이선스·바꾼 점 표시가 사용 조건입니다) */
function Credits() {
  const locale = useLegalLocale();
  const ui = legalUi(locale);
  return (
    <section className="mt-8 flex flex-col gap-3 border-t pt-6 text-sm leading-relaxed" style={{ borderColor: "#e2e4ec" }}>
      <h2 className="text-base font-bold">{ui.creditsHeading}</h2>
      <p style={{ color: UI_COLORS.muted }}>{ui.creditsIntro}</p>
      <ul className="flex flex-col gap-3">
        {CREDITS.map((c) => (
          <li key={c.title} className="rounded-2xl px-4 py-3" style={{ backgroundColor: UI_COLORS.surface }}>
            <p className="text-xs" style={{ color: UI_COLORS.muted }}>
              {c.usedFor[locale]}
            </p>
            <p className="font-semibold">
              {/* target="_blank" + rel: 새 탭에서 열고, 열린 페이지가 우리 페이지를 건드리지 못하게 */}
              <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {c.title}
              </a>{" "}
              by {c.author}
            </p>
            <p>
              <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {c.license}
              </a>
            </p>
            {c.changes && (
              <p className="text-xs" style={{ color: UI_COLORS.muted }}>
                {ui.creditChanges.replace("{changes}", c.changes[locale])}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 이용약관·개인정보처리방침 페이지 내용 */
export function LegalDocPage({ kind }: { kind: "terms" | "privacy" }) {
  const locale = useLegalLocale();
  const ui = legalUi(locale);
  const doc = legalDocs(locale)[kind];
  return (
    <LegalShell kind={kind} title={doc.title}>
      <DocBody doc={doc} updated={ui.updated.replace("{date}", POLICY_UPDATED)} />
      {kind === "terms" && <Credits />}
    </LegalShell>
  );
}
