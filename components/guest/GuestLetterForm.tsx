"use client";

// 마을 밖 사람이 스토리 링크로 들어와 편지를 쓰는 화면의 내용입니다. (안 B, 12.3)
// 흐름: ① 받는 사람 소개 + 내 이름 적기 → ② 편지 쓰기(마을 안 편지 쓰기 부품 LetterForm 그대로) → ③ 완료: 받는 사람 집 단계 그림
// 💡 로그인하지 않으므로 이름만 받습니다. 다음에 또 쓸 때 다시 적지 않도록 이름은 이 브라우저에 기억합니다.

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { LetterForm } from "@/components/letters/LetterForm";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/styles";
import { useMessages } from "@/i18n/LocaleContext";
import { GUEST_NAME_MAX, type GuestLetterError } from "@/lib/guest/rules";
import { recordStoryView } from "@/lib/guest/store";
import type { LetterDraft } from "@/lib/letters/drafts";
import type { PaperKey } from "@/lib/letters/papers";
import { UI_COLORS } from "@/lib/village/theme";
import { sendGuestLetterAction } from "@/app/to/[code]/actions";
import { HouseLevelPicture } from "./HouseLevelPicture";
import { Sentences } from "@/components/ui/Sentences";

interface GuestLetterFormProps {
  code: string;
  recipientName: string;
  /** 지금 받는 사람 집 단계 (0~5) */
  level: number;
  /** 개발용 연습 페이지(/to/demo)면 값이 있습니다: 기록을 남기지 않고, 보내기는 가짜로 끝나며 집이 after 단계가 됩니다 */
  demo?: { after: number };
}

/** 보낸 사람 이름을 기억해 두는 브라우저 저장 칸 이름 */
const NAME_STORAGE_KEY = "hyc-guest-name";
const EMPTY: LetterDraft = { content: "", paper: "plain" };

export const GUEST_CARD =
  "flex w-full max-w-sm flex-col items-center gap-3 rounded-[28px] bg-white px-6 py-8 text-center shadow-[0_12px_48px_rgba(20,26,54,0.14)]";

type Step = "name" | "write" | "sending" | "sent";

export function GuestLetterForm({ code, recipientName, level, demo }: GuestLetterFormProps) {
  const t = useMessages();
  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState("");
  // 화면이 뜬 뒤, 이 브라우저에 기억해 둔 이름이 있으면 채웁니다
  // (처음부터 넣으면 서버가 그린 화면(빈 칸)과 달라져 경고가 납니다)
  useEffect(() => {
    const saved = localStorage.getItem(NAME_STORAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저 저장소는 화면이 뜬 뒤에만 읽을 수 있어 한 번 채웁니다
    if (saved) setName((current) => current || saved);
  }, []);
  // 보내기에 실패했을 때 쓰던 편지를 되살리기 위한 값
  const [letter, setLetter] = useState<LetterDraft>(EMPTY);
  // 편지 쓰기 부품을 처음 상태로 다시 그리기 위한 번호 (실패 후 다시 쓰기)
  const [formKey, setFormKey] = useState(0);
  const [error, setError] = useState<GuestLetterError | null>(null);
  const [newLevel, setNewLevel] = useState(level);
  // 페이지가 열렸다는 기록을 한 번 남깁니다 (12.5, 마이그레이션 33: 공유 → 페이지 열림 → 편지 흐름을 보려고)
  // (연습 페이지는 데이터베이스에 남기지 않습니다)
  useEffect(() => {
    if (!demo) recordStoryView(code);
  }, [code, demo]);

  const trimmedName = name.trim();
  const nameLength = [...trimmedName].length;
  const nameOk = nameLength >= 1 && nameLength <= GUEST_NAME_MAX;

  async function submit(content: string, paper: PaperKey) {
    setLetter({ content, paper });
    setStep("sending");
    setError(null);
    // 연습 페이지: 서버에 보내지 않고, 잠깐 "보내는 중"을 보여 준 뒤 완료 화면으로
    if (demo) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      setNewLevel(demo.after);
      setStep("sent");
      return;
    }
    try {
      const result = await sendGuestLetterAction({ code, senderName: trimmedName, content, paper });
      if (result.ok) {
        setNewLevel(result.level);
        setStep("sent");
        return;
      }
      setError(result.error);
    } catch {
      setError("failed");
    }
    // 실패: 쓰던 편지 그대로 다시 쓰기 화면으로
    setFormKey((k) => k + 1);
    setStep("write");
  }

  // ③ 완료
  if (step === "sent") {
    const levelName = t.guestLevelNames[newLevel] ?? "";
    return (
      <div className={GUEST_CARD} style={{ color: UI_COLORS.navy }}>
        <h1 className="text-xl font-bold tracking-tight">{t.guestSentTitle.replace("{name}", recipientName)}</h1>
        <div className="w-full rounded-3xl px-2 pt-3" style={{ backgroundColor: "#1d2547" }}>
          <HouseLevelPicture level={newLevel} className="w-full" label={levelName} />
        </div>
        <p className="text-base font-bold">
          {t.guestHouseLevel.replace("{name}", recipientName).replace("{lv}", String(newLevel))}
        </p>
        <p className="-mt-2 text-sm" style={{ color: UI_COLORS.muted }}>
          {levelName}
        </p>
        <Link href="/" className={`${PRIMARY_BUTTON} mt-2`}>
          {t.guestMakeOwn}
        </Link>
        <p className="text-xs" style={{ color: UI_COLORS.muted }}>
          {t.appName}
        </p>
      </div>
    );
  }

  // ② 편지 쓰기 (보내는 중에도 같은 화면 위에 덮개만 씌웁니다)
  if (step === "write" || step === "sending") {
    return (
      <div
        className="relative flex h-[min(720px,calc(100dvh-40px))] w-full max-w-md flex-col gap-3 rounded-[28px] bg-white p-4 shadow-[0_12px_48px_rgba(20,26,54,0.14)]"
        style={{ color: UI_COLORS.navy }}
      >
        {error && (
          <p role="alert" className="shrink-0 text-center text-sm font-semibold" style={{ color: UI_COLORS.accent }}>
            <Sentences
              text={error === "too_many" ? t.guestTooMany : error === "closed" ? t.guestClosedDesc : error === "invalid_code" ? t.guestInvalidDesc : t.guestSendFailed}
            />
          </p>
        )}
        <LetterForm
          key={formKey}
          toName={recipientName}
          fromName={trimmedName}
          initial={letter}
          draft={null}
          mode="new"
          closed={false}
          onDraftChange={() => {}}
          onSubmit={submit}
        />
        {step === "sending" && (
          <div className="absolute inset-0 flex items-center justify-center rounded-[28px] bg-white/60" role="status" aria-label={t.letterSending}>
            <Loader2 className="size-8 animate-spin" style={{ color: UI_COLORS.navy }} aria-hidden="true" />
          </div>
        )}
      </div>
    );
  }

  // ① 받는 사람 소개 + 이름 적기
  return (
    <div className={GUEST_CARD} style={{ color: UI_COLORS.navy }}>
      <div className="w-full rounded-3xl px-2 pt-3" style={{ backgroundColor: "#1d2547" }}>
        <HouseLevelPicture level={level} className="w-full" label={t.guestLevelNames[level]} />
      </div>
      <h1 className="mt-1 break-words text-xl font-bold tracking-tight">{t.guestPageTitle.replace("{name}", recipientName)}</h1>
      <p className="text-sm" style={{ color: UI_COLORS.muted }}>
        <Sentences text={t.guestPageDesc.replaceAll("{name}", recipientName)} />
      </p>
      <form
        className="mt-2 flex w-full flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nameOk) return;
          localStorage.setItem(NAME_STORAGE_KEY, trimmedName);
          setStep("write");
        }}
      >
        <div className="flex w-full flex-col gap-2 text-left">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="guest-name" className="text-sm font-semibold">
              {t.guestNameLabel}
            </label>
            <p className="text-xs tabular-nums" style={{ color: nameLength > GUEST_NAME_MAX ? UI_COLORS.accent : UI_COLORS.muted }}>
              {nameLength} / {GUEST_NAME_MAX}
            </p>
          </div>
          <input
            id="guest-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.guestNamePlaceholder}
            autoComplete="nickname"
            // text-base(16px): 아이폰이 입력할 때 화면을 확대하지 않는 최소 글자 크기
            className="h-13 w-full rounded-2xl border border-transparent px-4 text-base outline-none transition-colors placeholder:text-[#a9aec0] focus:border-[#232b52]/30"
            style={{ backgroundColor: UI_COLORS.surface }}
          />
        </div>
        <button type="submit" className={PRIMARY_BUTTON} disabled={!nameOk}>
          {t.guestStart}
        </button>
      </form>
      <Link href="/" className="text-xs underline-offset-2 hover:underline" style={{ color: UI_COLORS.muted }}>
        {t.appName}
      </Link>
      {/* ⚠️ 12.4 사용자 결정: 이용약관·개인정보처리방침 링크는 이 화면에서 뺌 (전에는 여기 LegalLinks가 있었음).
          로그인 없이 이름·편지를 받는 화면이라, 나중에 다시 넣을 수 있음 → components/legal/LegalLinks */}
    </div>
  );
}

/** 사용할 수 없는 링크 / 마감 안내 카드 */
export function GuestNotice({ kind }: { kind: "invalid" | "closed" }) {
  const t = useMessages();
  return (
    <div className={GUEST_CARD} style={{ color: UI_COLORS.navy }}>
      <h1 className="text-xl font-bold tracking-tight">{kind === "invalid" ? t.guestInvalidTitle : t.guestClosedTitle}</h1>
      <p className="text-sm" style={{ color: UI_COLORS.muted }}>
        {kind === "invalid" ? t.guestInvalidDesc : t.guestClosedDesc}
      </p>
      <Link href="/" className={`${SECONDARY_BUTTON} mt-3`}>
        {t.guestMakeOwn}
      </Link>
    </div>
  );
}
