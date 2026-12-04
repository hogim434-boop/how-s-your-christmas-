"use client";

// 문의하기 폼 (/contact). 12.4
// 흐름: 종류 고르기 → 내용 쓰기 → (원하면) 답장 받을 메일 → 보내기 → 완료 화면
// 💡 보내기는 서버 동작(app/contact/actions.ts)이 하고, 거기서 비밀 키로 DB에 저장합니다.
//    로그인하지 않아도 보낼 수 있습니다 (로그인이 안 되는 문제도 문의할 수 있게).

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Loader2 } from "lucide-react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/styles";
import { LegalShell, useLegalLocale } from "@/components/legal/LegalPage";
import { legalUi } from "@/i18n/legal";
import { CONTACT_CATEGORIES, CONTACT_MESSAGE_MAX, checkContact, contactLength, type ContactCategory, type ContactError } from "@/lib/contact/rules";
import { PRIVACY_PATH } from "@/lib/legal";
import { UI_COLORS } from "@/lib/village/theme";
import { submitContactAction } from "@/app/contact/actions";

/** 입력 칸 모양 (편지 화면의 이름 칸과 같게). text-base(16px): 아이폰이 입력할 때 화면을 확대하지 않는 최소 글자 크기 */
const FIELD =
  "w-full rounded-2xl border border-transparent px-4 text-base outline-none transition-colors placeholder:text-[#a9aec0] focus:border-[#232b52]/30";

export function ContactForm() {
  const locale = useLegalLocale();
  const ui = legalUi(locale);
  const [category, setCategory] = useState<ContactCategory>("bug");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<ContactError | null>(null);
  const [sent, setSent] = useState(false);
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
          setSent(true);
          setMessage("");
          return;
        }
        setError(result.error);
      } catch {
        setError("failed");
      }
    });
  }

  // 완료 화면
  if (sent) {
    return (
      <LegalShell kind="contact" title={ui.contact}>
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <span className="flex size-14 items-center justify-center rounded-full" style={{ backgroundColor: UI_COLORS.surface }}>
            <Check className="size-7" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-bold">{ui.contactSentTitle}</h2>
          <p className="text-sm" style={{ color: UI_COLORS.muted }}>
            {ui.contactSentDesc}
          </p>
          <Link href="/" className={`${PRIMARY_BUTTON} mt-3`}>
            {ui.contactHome}
          </Link>
          <button type="button" onClick={() => setSent(false)} className={SECONDARY_BUTTON}>
            {ui.contactSendAnother}
          </button>
        </div>
      </LegalShell>
    );
  }

  const [agreeBefore, agreeAfter] = ui.contactAgree.split("{privacy}");

  return (
    <LegalShell kind="contact" title={ui.contact}>
      {/* noValidate: 브라우저 기본 말풍선 대신 우리 안내 문구로 메일 모양 오류를 보여 줍니다 */}
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p className="text-sm leading-relaxed" style={{ color: UI_COLORS.muted }}>
          {ui.contactIntro}
        </p>

        {/* 종류: 4개 버튼 중 하나 (2×2). 라디오 버튼처럼 하나만 고를 수 있습니다 */}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">{ui.contactCategory}</legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {CONTACT_CATEGORIES.map((c) => {
              const on = c === category;
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setCategory(c)}
                  className="flex min-h-11 items-center justify-center rounded-2xl px-3 text-sm font-semibold transition active:scale-[0.98]"
                  style={on ? { backgroundColor: UI_COLORS.navy, color: "#fff" } : { backgroundColor: UI_COLORS.surface, color: UI_COLORS.navy }}
                >
                  {ui.contactCategories[c]}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* 내용 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="contact-message" className="text-sm font-semibold">
              {ui.contactMessage}
            </label>
            <p className="text-xs tabular-nums" style={{ color: tooLong ? UI_COLORS.accent : UI_COLORS.muted }}>
              {length} / {CONTACT_MESSAGE_MAX}
            </p>
          </div>
          <textarea
            id="contact-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={ui.contactMessagePlaceholder}
            rows={7}
            className={`${FIELD} resize-none py-3 leading-relaxed`}
            style={{ backgroundColor: UI_COLORS.surface }}
          />
        </div>

        {/* 답장 받을 메일 (선택) */}
        <div className="flex flex-col gap-2">
          <label htmlFor="contact-email" className="text-sm font-semibold">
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
            className={`${FIELD} h-13`}
            style={{ backgroundColor: UI_COLORS.surface }}
          />
          <p className="text-xs leading-relaxed" style={{ color: UI_COLORS.muted }}>
            {ui.contactEmailHint}
          </p>
        </div>

        {error && (
          <p role="alert" className="text-center text-sm font-semibold" style={{ color: UI_COLORS.accent }}>
            {ui.contactErrors[error]}
          </p>
        )}

        <div className="flex flex-col gap-2">
          {/* 내용이 비었거나 너무 길면 누를 수 없습니다 */}
          <button type="submit" className={PRIMARY_BUTTON} disabled={pending || length < 1 || tooLong}>
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {ui.contactSending}
              </>
            ) : (
              ui.contactSend
            )}
          </button>
          <p className="text-center text-xs" style={{ color: UI_COLORS.muted }}>
            {agreeBefore}
            <Link href={PRIVACY_PATH} className="underline underline-offset-2">
              {ui.privacy}
            </Link>
            {agreeAfter}
          </p>
        </div>
      </form>
    </LegalShell>
  );
}
