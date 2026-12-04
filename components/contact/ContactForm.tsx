"use client";

// 문의하기 폼 (/contact). 12.4, 같은 날 2차 디자인
// 흐름: 종류 카드 고르기 → 내용 쓰기 → (원하면) 답장 받을 메일 → 아래에 붙은 "보내기" → 소인이 찍히는 완료 화면
// 💡 실제 앱 문의 화면의 공통점을 따랐습니다: 짧은 폼, 종류를 먼저 고르기, 보낸 뒤 "다음에 무슨 일이 생기는지" 알려 주기,
//    휴대폰에서 엄지로 누르기 쉬운 화면 아래 고정 버튼, 메일로 직접 보내는 길도 함께
// 💡 보내기는 서버 동작(app/contact/actions.ts)이 하고, 거기서 비밀 키로 DB에 저장합니다.
//    로그인하지 않아도 보낼 수 있습니다 (로그인이 안 되는 문제도 문의할 수 있게).

import { useState, useTransition } from "react";
import Link from "next/link";
import { Bug, Check, Lightbulb, Loader2, MessageSquareMore, UserRound, type LucideIcon } from "lucide-react";
import { LEGAL_COLORS, LegalShell, Postmark, useLegalLocale } from "@/components/legal/LegalPage";
import { legalUi } from "@/i18n/legal";
import { CONTACT_CATEGORIES, CONTACT_MESSAGE_MAX, checkContact, contactLength, type ContactCategory, type ContactError } from "@/lib/contact/rules";
import { OPERATOR, PRIVACY_PATH } from "@/lib/legal";
import { submitContactAction } from "@/app/contact/actions";

/** 종류 카드의 그림 */
const CATEGORY_ICONS: Record<ContactCategory, LucideIcon> = {
  bug: Bug,
  idea: Lightbulb,
  account: UserRound,
  other: MessageSquareMore,
};

/** 입력 칸 모양. text-base(16px): 아이폰이 입력할 때 화면을 확대하지 않는 최소 글자 크기 */
const FIELD =
  "w-full rounded-2xl border-2 border-transparent px-4 text-base outline-none transition-colors placeholder:text-[#a9aec0] focus:border-[#232b52]/25";

/** 오늘 날짜 "2026.12.04" (완료 소인에 찍음) */
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

export function ContactForm() {
  const locale = useLegalLocale();
  const ui = legalUi(locale);
  const [category, setCategory] = useState<ContactCategory>("bug");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<ContactError | null>(null);
  const [sentOn, setSentOn] = useState<string | null>(null);
  // 💡 useTransition: 서버에 보내는 동안 pending이 true가 되어 "보내는 중" 표시를 할 수 있습니다
  const [pending, startTransition] = useTransition();

  const length = contactLength(message.trim());
  const tooLong = length > CONTACT_MESSAGE_MAX;

  function submit() {
    // 보내기 전에 화면에서도 한 번 검사합니다 (서버와 DB도 다시 검사합니다)
    const checked = checkContact({ category, message, replyEmail: email });
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const result = await submitContactAction({ category, message, replyEmail: email, locale });
        if (result.ok) {
          setSentOn(today());
          setMessage("");
          window.scrollTo({ top: 0 });
          return;
        }
        setError(result.error);
      } catch {
        setError("failed");
      }
    });
  }

  // 완료 화면: 소인이 한 번 찍히고, 다음에 무슨 일이 생기는지 알려 줍니다
  if (sentOn) {
    return (
      <LegalShell kind="contact" title={ui.contactSentTitle}>
        <section className="flex flex-col items-center gap-4 rounded-[24px] px-6 py-8 text-center" style={{ backgroundColor: LEGAL_COLORS.paper }}>
          <Postmark top={ui.sentStamp} bottom={sentOn} stamp size={104} />
          <p className="text-[15px] leading-relaxed">{ui.contactSentDesc}</p>
          {email.trim() && (
            <p className="text-sm leading-relaxed" style={{ color: LEGAL_COLORS.muted }}>
              {ui.contactReplyNote}
            </p>
          )}
          <div className="mt-2 flex w-full flex-col gap-2">
            <Link
              href="/"
              className="flex h-13 w-full items-center justify-center rounded-2xl text-[15px] font-semibold text-white transition active:scale-[0.98]"
              style={{ backgroundColor: LEGAL_COLORS.ink }}
            >
              {ui.contactHome}
            </Link>
            <button
              type="button"
              onClick={() => setSentOn(null)}
              className="flex h-13 w-full items-center justify-center rounded-2xl text-[15px] font-semibold transition active:scale-[0.98]"
              style={{ backgroundColor: LEGAL_COLORS.tint }}
            >
              {ui.contactSendAnother}
            </button>
          </div>
        </section>
      </LegalShell>
    );
  }

  const [agreeBefore, agreeAfter] = ui.contactAgree.split("{privacy}");
  const canSend = !pending && length >= 1 && !tooLong;

  return (
    <LegalShell kind="contact" title={ui.contact} subtitle={ui.contactIntro} bottomBar>
      {/* noValidate: 브라우저 기본 말풍선 대신 우리 안내 문구로 메일 모양 오류를 보여 줍니다 */}
      <form
        id="contact-form"
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {/* 종류: 그림 + 이름 + 한 줄 설명 카드 4개 (2×2). 라디오 버튼처럼 하나만 고를 수 있습니다 */}
        <fieldset>
          <legend className="mb-2.5 px-1 text-sm font-semibold">{ui.contactCategory}</legend>
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={ui.contactCategory}>
            {CONTACT_CATEGORIES.map((c) => {
              const on = c === category;
              const Icon = CATEGORY_ICONS[c];
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setCategory(c)}
                  className="relative flex min-h-[92px] flex-col items-start gap-2 rounded-[20px] border-2 p-3.5 text-left transition active:scale-[0.98]"
                  style={{
                    backgroundColor: LEGAL_COLORS.paper,
                    borderColor: on ? LEGAL_COLORS.ink : "transparent",
                  }}
                >
                  <span
                    className="flex size-8 items-center justify-center rounded-full transition-colors"
                    style={on ? { backgroundColor: LEGAL_COLORS.ink, color: "#fff" } : { backgroundColor: LEGAL_COLORS.tint }}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="flex flex-col">
                    <span className="text-[14px] font-bold">{ui.contactCategories[c]}</span>
                    <span className="text-[11.5px] leading-snug" style={{ color: LEGAL_COLORS.muted }}>
                      {ui.contactCategoryHints[c]}
                    </span>
                  </span>
                  {on && (
                    <Check className="absolute right-3 top-3 size-4" style={{ color: LEGAL_COLORS.ink }} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* 내용 + 메일: 종이 한 장 안에 */}
        <div className="flex flex-col gap-5 rounded-[24px] p-4" style={{ backgroundColor: LEGAL_COLORS.paper }}>
          <div className="flex flex-col gap-2">
            <label htmlFor="contact-message" className="px-1 text-sm font-semibold">
              {ui.contactMessage}
            </label>
            {/* 글자 수는 칸 안 오른쪽 아래에 */}
            <div className="relative">
              <textarea
                id="contact-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={ui.contactMessagePlaceholder}
                rows={7}
                aria-describedby="contact-count"
                className={`${FIELD} resize-none pb-8 pt-3 leading-relaxed`}
                style={{ backgroundColor: LEGAL_COLORS.tint }}
              />
              <p
                id="contact-count"
                className="pointer-events-none absolute bottom-3 right-4 text-xs tabular-nums"
                style={{ color: tooLong ? LEGAL_COLORS.holly : LEGAL_COLORS.muted }}
              >
                {length} / {CONTACT_MESSAGE_MAX}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="contact-email" className="px-1 text-sm font-semibold">
              {ui.contactEmail}
            </label>
            <input
              id="contact-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              aria-describedby="contact-email-hint"
              className={`${FIELD} h-13`}
              style={{ backgroundColor: LEGAL_COLORS.tint }}
            />
            <p id="contact-email-hint" className="px-1 text-xs leading-relaxed" style={{ color: LEGAL_COLORS.muted }}>
              {ui.contactEmailHint}
            </p>
          </div>
        </div>

        {/* 메일로 직접 보내는 길 */}
        <p className="text-center text-xs leading-relaxed" style={{ color: LEGAL_COLORS.muted }}>
          {ui.contactDirect}
          <br />
          <a href={`mailto:${OPERATOR.email}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2" style={{ color: LEGAL_COLORS.ink }}>
            {OPERATOR.email}
          </a>
        </p>
      </form>

      {/* 화면 아래에 붙은 보내기 버튼 (엄지로 누르기 쉬운 자리). 내용이 비었거나 너무 길면 누를 수 없습니다 */}
      <div
        className="fixed inset-x-0 bottom-0 z-20 border-t px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5"
        style={{ backgroundColor: "rgba(253,253,255,0.9)", borderColor: LEGAL_COLORS.line, backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }}
      >
        <div className="mx-auto flex max-w-xl flex-col gap-2">
          {error && (
            <p role="alert" className="text-center text-sm font-semibold" style={{ color: LEGAL_COLORS.holly }}>
              {ui.contactErrors[error]}
            </p>
          )}
          <button
            type="submit"
            form="contact-form"
            disabled={!canSend}
            className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold text-white transition active:scale-[0.98] disabled:bg-[#c9ccd8]"
            style={canSend ? { backgroundColor: LEGAL_COLORS.ink } : undefined}
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {ui.contactSending}
              </>
            ) : (
              ui.contactSend
            )}
          </button>
          <p className="text-center text-[11px]" style={{ color: LEGAL_COLORS.muted }}>
            {agreeBefore}
            <Link href={PRIVACY_PATH} className="underline underline-offset-2">
              {ui.privacy}
            </Link>
            {agreeAfter}
          </p>
        </div>
      </div>
    </LegalShell>
  );
}
