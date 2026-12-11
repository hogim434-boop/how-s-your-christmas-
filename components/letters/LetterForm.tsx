"use client";

// 편지 쓰기 창 안의 내용입니다. (F004 편지 보내기, F006 편지 수정)
// 11.26 사용자 요청으로 크게 키웠습니다:
//  - 화면을 거의 다 채우는 "큰 편지지" (줄이 그어진 종이, 위에 ○○님께, 아래에 △△ 드림)
//  - 편지지 고르기 (5종, 12.3 디자인 교체. 받는 사람도 같은 편지지로 봅니다)
//  - 유료 편지지 20종 (12.9): 무료 5종 뒤에 큰 견본 카드로 이어집니다(가로로 넘김). 안 산 사람도 골라서
//    "내가 쓴 편지에 입혀" 미리 볼 수 있고, 그 상태에서는 보내기 버튼이 같은 크기의 「150円で全て解放」 버튼으로 바뀝니다
//    결제하고 돌아오면 편지지 위로 금가루가 한 번 반짝입니다 (게임·앱 판매 화면 조사 결과 ①~③)
//  - 임시 저장: 쓰는 동안 계속 기억해 두어, 창을 닫아도 다시 열면 이어서 쓸 수 있습니다
//  - 보내기 연출: 편지지가 접혀 봉투가 되고, 아래 우체통 쪽으로 쏙 들어갑니다
//
// 이 부품은 "보내기를 누르면 onSubmit(글, 편지지)을 부른다"까지만 합니다.
// 실제로 어디에 저장하는지는 모릅니다 → 나중에 진짜 서버로 바꿔도 이 파일은 그대로 둘 수 있습니다.

import { useCallback, useEffect, useEffectEvent, useRef, useState, type CSSProperties } from "react";
import { Check, ChevronLeft, ChevronRight, Lock, RotateCcw, Send, X } from "lucide-react";
import { PRIMARY_BUTTON } from "@/components/ui/styles";
import { useMessages } from "@/i18n/LocaleContext";
import { draftFor, type LetterDraft } from "@/lib/letters/drafts";
import type { PromoResult } from "@/lib/letters/purchases";
import { isPremiumPaper, PAPER_KEYS, PREMIUM_PAPER_KEYS, PREVIEW_PREMIUM_KEYS, type PaperKey } from "@/lib/letters/papers";
import { LETTER_MAX_LENGTH, letterLength, validateLetter } from "@/lib/letters/rules";
import { UI_COLORS } from "@/lib/village/theme";
import { PaperDecor } from "./PaperDecor";
import { PaperThumb, THUMB_H, THUMB_W } from "./PaperThumb";
import { PAPER_LOOK } from "./paperLook";

interface LetterFormProps {
  /** 받는 사람 이름 */
  toName: string;
  /** 보내는 사람(나) 이름 */
  fromName: string;
  /** 처음 상태: 고치기면 보낸 글·편지지, 새 편지면 빈 글·기본 편지지 */
  initial: LetterDraft;
  /** 임시 저장된 글 (없으면 null). 있으면 이 글로 시작합니다 */
  draft: LetterDraft | null;
  /** new = 새 편지, edit = 이미 보낸 편지 고치기 */
  mode: "new" | "edit";
  /** true면 편지 쓰기가 끝난 상태(12.25 이후): 입력칸 대신 안내만 보여 줍니다 */
  closed: boolean;
  /** 쓰는 중인 글이 바뀔 때마다 알려 줍니다. 저장할 것이 없으면 null (받은 쪽이 임시 저장을 맡습니다) */
  onDraftChange: (draft: LetterDraft | null) => void;
  onSubmit: (content: string, paper: PaperKey) => void;
  /**
   * 유료 편지지 세트 (12.9). 없으면 무료 5종만 보입니다 (마을 밖 손님 편지 등)
   * - owned: 샀는지 / buying: 결제 화면으로 넘어가는 중 / justUnlocked: 방금 결제하고 돌아옴 (금가루 연출)
   * - onBuy: 쓰던 글·고른 편지지를 넘겨줍니다 (결제 뒤 돌아와서 이어 쓰도록 부모가 임시 저장합니다)
   */
  /** comingSoon: 결제 준비 중(Stripe 승인 전) → 편지지는 구경만, 결제 버튼 대신 「Coming soon」 */
  /** onRedeem: 홍보 협업 쿠폰 코드 넣기 (12.11). 성공하면 부모가 owned를 true로 바꿉니다 */
  premium?: {
    owned: boolean;
    buying: boolean;
    justUnlocked?: boolean;
    comingSoon?: boolean;
    onBuy: (content: string, paper: PaperKey) => void;
    onRedeem?: (code: string) => Promise<PromoResult>;
  };
}

/** 편지지 줄의 카드 사이 간격(px, gap-2)과 왼쪽 여백(px, px-1) */
const ROW_GAP = 8;
const ROW_PAD = 4;

/** 글 한 줄의 높이(px). 편지지의 줄 간격과 글줄을 똑같이 맞추는 데 씁니다 */
const LINE_HEIGHT = 32;
/** 보내기 연출 길이(ms). 아래 봉투에 건 움직임 클래스의 1300ms와 같아야 합니다 */
const SEND_ANIMATION_MS = 1300;
/** 편지지 안에서 그림 여백을 뺀 "글 자리"에 늘 있어야 하는 높이(px): 받는 사람 줄 + 간격 + 아래 글자 수·보내는 사람 줄 + 테두리 */
const PAPER_CHROME = 64;
/** 글 칸이 적어도 이만큼(3줄)은 보이도록 합니다 (12.11: 아이폰에서 유료 편지지 글 칸이 0이 되던 문제) */
const MIN_TEXT_HEIGHT = LINE_HEIGHT * 3;
/** 그림을 이것보다 더 작게는 줄이지 않습니다 (너무 작으면 그림을 알아볼 수 없어서) */
const MIN_DECOR_SCALE = 0.5;

/** "214px 28px 30px" 같은 여백 글을 위·오른쪽·아래·왼쪽 숫자 4개로 나눕니다 (CSS 여백 쓰는 법과 같은 규칙) */
function parsePadding(padding: string): [number, number, number, number] {
  const v = padding.trim().split(/\s+/).map((x) => parseFloat(x) || 0);
  const [top, right = top, bottom = top, left = right] = v;
  return [top, right, bottom, left];
}

/**
 * 편지지 상자의 높이를 잽니다. 상자 크기가 바뀌면(키보드가 올라올 때 등) 다시 잽니다.
 * 💡 ResizeObserver: 크기가 바뀔 때마다 알려 주는 브라우저 기능입니다
 * 💡 콜백 ref: 상자가 화면에 붙는 순간 재기 시작하고, 떨어지면(return 함수) 멈춥니다
 */
function useBoxHeight() {
  const [height, setHeight] = useState(0);
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const observer = new ResizeObserver(() => setHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, height };
}

/** 그림 여백 때문에 글 칸이 3줄보다 작아지면, 그림을 줄일 비율(0.5~1)을 돌려줍니다 */
function decorScaleFor(boxHeight: number, padTop: number, padBottom: number) {
  // 아직 높이를 못 쟀거나(0) 여백이 없으면 줄이지 않습니다
  if (boxHeight === 0 || padTop + padBottom === 0) return 1;
  const room = boxHeight - PAPER_CHROME - MIN_TEXT_HEIGHT; // 그림 여백에 쓸 수 있는 높이
  return Math.min(1, Math.max(MIN_DECOR_SCALE, room / (padTop + padBottom)));
}

export function LetterForm({ toName, fromName, initial, draft, mode, closed, onDraftChange, onSubmit, premium }: LetterFormProps) {
  const t = useMessages();
  // 편지지 상자 높이 (화면이 작을 때 그림을 줄이는 데 씁니다). 훅은 아래 "편지 끝" 화면으로 빠지기 전에 불러야 합니다
  const { ref: paperBox, height: paperBoxHeight } = useBoxHeight();
  // 지금 편지지에 적힌 글과 고른 편지지. 임시 저장된 글이 있으면 그것으로 시작합니다
  const [content, setContent] = useState(draft?.content ?? initial.content);
  const [paper, setPaper] = useState<PaperKey>(draft?.paper ?? initial.paper);
  // "쓰던 편지를 불러왔어요" 안내를 보일지
  const [restored, setRestored] = useState(draft !== null);
  // 보내기 연출이 진행 중인지
  const [sending, setSending] = useState(false);
  // 쿠폰 코드 입력 (12.11): 입력칸이 열렸는지·넣은 코드·오류 문장·확인 중인지
  const [codeOpen, setCodeOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  // 편지지 고르기 줄: 창이 열릴 때 고른 카드가 화면 밖(오른쪽)에 있으면 보이는 곳까지 넘겨 둡니다
  const paperRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = paperRow.current;
    const chosen = row?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (row && chosen) row.scrollLeft = Math.max(0, chosen.offsetLeft - row.clientWidth / 2 + chosen.clientWidth / 2);
  }, []);
  // 편지지 줄의 카드 폭: 줄 폭에 맞춰, 오른쪽 끝 카드가 늘 반쯤 걸쳐 보이게 정합니다 (12.10 A안: "옆에 더 있다"는 신호)
  const [thumbW, setThumbW] = useState(THUMB_W);
  // 줄을 끝까지 넘겼는지. 아직이면 오른쪽 끝을 흐리게 하고 › 를 보여 줍니다 (12.10 B안)
  const [rowAtEnd, setRowAtEnd] = useState(false);
  // 줄이 맨 앞인지. 조금이라도 넘겼으면 왼쪽에도 ‹ 를 보여 줍니다 (12.10)
  const [rowAtStart, setRowAtStart] = useState(true);
  const checkRowEnd = () => {
    const row = paperRow.current;
    if (!row) return;
    setRowAtEnd(row.scrollLeft + row.clientWidth >= row.scrollWidth - 2);
    setRowAtStart(row.scrollLeft <= 2);
  };
  /** 편지지 줄을 한 칸(지금 다 보이는 카드 수만큼) 넘깁니다. direction: 1 = 오른쪽(다음), -1 = 왼쪽(이전) */
  const pageRow = (direction: 1 | -1) => {
    const row = paperRow.current;
    if (!row) return;
    const step = thumbW + ROW_GAP;
    const fullCards = Math.max(1, Math.floor((row.clientWidth - ROW_PAD) / step));
    row.scrollBy({ left: direction * fullCards * step, behavior: "smooth" });
  };
  useEffect(() => {
    const row = paperRow.current;
    if (!row) return;
    // 💡 ResizeObserver: 줄의 폭이 바뀔 때(화면 회전 등)마다 알려 주는 브라우저 도구입니다
    const observer = new ResizeObserver(() => {
      // 왼쪽 여백(4px)을 뺀 폭에 "카드 n장 + 반 장"이 딱 들어가게 카드 폭을 계산합니다
      const width = row.clientWidth - ROW_PAD;
      const n = Math.max(1, Math.round((width - THUMB_W / 2) / (THUMB_W + ROW_GAP)));
      setThumbW((width - n * ROW_GAP) / (n + 0.5));
      checkRowEnd();
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, []);
  const choosePaper = (key: PaperKey) => setPaper(key);

  // 💡 useEffectEvent: "효과(useEffect) 안에서 부르는 함수"를 만드는 React 도구입니다.
  //    항상 가장 최신 값(글, 편지지, 부모가 준 함수)을 쓰면서도, 그 값들이 바뀔 때마다 효과가 다시 돌지는 않습니다.
  const notifyDraft = useEffectEvent(() => onDraftChange(draftFor({ content, paper }, initial)));
  const submitNow = useEffectEvent(() => onSubmit(content, paper));

  // 글이나 편지지가 바뀔 때마다 임시 저장 (처음 상태와 같으면 저장할 것 없음)
  useEffect(() => {
    notifyDraft();
  }, [content, paper]);

  // 보내기 연출이 끝나면 진짜로 보냅니다. 중간에 창이 닫히면 타이머를 지워 보내지 않습니다
  useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(submitNow, SEND_ANIMATION_MS);
    return () => clearTimeout(timer);
  }, [sending]);

  if (closed) {
    return (
      <p className="py-8 text-center text-sm" style={{ color: UI_COLORS.muted }}>
        {t.lettersClosed}
      </p>
    );
  }

  /**
   * 안 산 사람에게 실루엣으로만 보여 주는 유료 편지지인지 (12.10)
   * 공개된 3종(PREVIEW_PREMIUM_KEYS)만 그대로 보여 줍니다
   * (12.10: 예전엔 "창을 열 때 골라져 있던 편지지"도 보여 줬지만, 고른 채 새로고침하거나 닫았다 다시 열면 숨긴 편지지가 다 보여서 뺐습니다)
   */
  const isHidden = (key: PaperKey) =>
    isPremiumPaper(key) &&
    premium !== undefined &&
    !premium.owned &&
    !PREVIEW_PREMIUM_KEYS.includes(key as (typeof PREVIEW_PREMIUM_KEYS)[number]);
  // 지금 고른 편지지가 실루엣 편지지면, 위의 큰 편지지도 실루엣(회색 종이 + 장식 그림자)으로 보여 줍니다
  const paperHidden = isHidden(paper);
  // 실루엣일 때 글자 색은 무늬 없는 기본 편지지(plain) 색을 빌려 쓰고, 여백만 원래 편지지 것을 씁니다 (장식을 피해 글이 들어가도록)
  const look = paperHidden
    ? { ...PAPER_LOOK.plain, background: { backgroundColor: "#ece7de" }, padding: PAPER_LOOK[paper].padding }
    : PAPER_LOOK[paper];
  // 화면이 작으면(아이폰 Safari 등) 그림과 위·아래 여백을 같은 비율로 줄여 글 칸을 지킵니다
  const [padTop, padRight, padBottom, padLeft] = parsePadding(look.padding);
  const decorScale = decorScaleFor(paperBoxHeight, padTop, padBottom);
  const paperPadding = `${padTop * decorScale}px ${padRight}px ${padBottom * decorScale}px ${padLeft}px`;
  // 장식 그림 층: 상자보다 1/비율만큼 크게 만든 뒤 비율만큼 줄이면, 꽉 차는 테두리는 그대로 꽉 차고
  // 크기가 정해진 그림(트리·달 등)만 작아집니다. 비율이 1이면 아무것도 바꾸지 않습니다
  const decorLayer: CSSProperties =
    decorScale < 1
      ? { width: `${100 / decorScale}%`, height: `${100 / decorScale}%`, transform: `scale(${decorScale})`, transformOrigin: "0 0" }
      : { width: "100%", height: "100%" };
  const length = letterLength(content);
  const check = validateLetter(content);
  // 고치기 모드에서 글도 편지지도 그대로면 다시 보낼 필요가 없습니다
  const unchanged = mode === "edit" && content === initial.content && paper === initial.paper;
  const canSend = check === "ok" && !unchanged && !sending;
  // 안 산 유료 편지지를 고른 상태: 보내기 대신 결제 버튼을 보여 줍니다
  const needsUnlock = premium !== undefined && !premium.owned && isPremiumPaper(paper);

  // ── 쿠폰 코드 (12.11) ──
  // 안내 줄 오른쪽 「コードを入力」을 누르면, 결제 버튼 자리가 같은 높이의 입력칸으로 바뀝니다 (편지지 높이 그대로)
  const canRedeem = needsUnlock && premium.onRedeem !== undefined;
  const promoErrors: Partial<Record<PromoResult, string>> = {
    invalid: t.promoInvalid,
    expired: t.promoExpired,
    sold_out: t.promoSoldOut,
  };
  const submitCode = async () => {
    if (!premium?.onRedeem || !code.trim() || redeeming) return;
    setRedeeming(true);
    setCodeError(null);
    const result = await premium.onRedeem(code);
    setRedeeming(false);
    // 성공하면 부모가 owned를 바꿔 보내기 버튼으로 돌아갑니다. 실패는 안내 줄에 한 문장
    if (result === "ok" || result === "already_owned") {
      setCodeOpen(false);
      setCode("");
    } else {
      setCodeError(promoErrors[result] ?? t.promoFailed);
    }
  };

  const paperNames: Record<PaperKey, string> = {
    tree: t.paperTree,
    plain: t.paperPlain,
    knit: t.paperKnit,
    snow: t.paperSnow,
    candy: t.paperCandy,
    ...t.premiumPaperNames,
  };

  /** 편지지 견본 카드 한 장 (무료·유료 같이 씀). 유료는 금색 테두리, 안 샀으면 작은 자물쇠를 얹습니다 */
  const paperCard = (key: PaperKey) => {
    const selected = key === paper;
    const isPremium = isPremiumPaper(key);
    const locked = isPremium && premium !== undefined && !premium.owned;
    // 안 산 사람에게는 3종만 보여 주고 나머지는 실루엣만 (12.10)
    // 실루엣 카드도 고를 수 있습니다: 고르면 위의 큰 편지지에 실루엣이 뜨고, 아래 버튼도 그대로 누를 수 있습니다 (12.10 피드백)
    const hidden = isHidden(key);
    const disabled = sending;
    return (
      // 💡 <button> 대신 div + role="radio"를 씁니다: 견본 안에 편지지 그림의 버튼(🔔 등)이 들어 있어서,
      //    버튼 안에 버튼을 넣으면 HTML 규칙 위반이 되기 때문입니다. 키보드(Enter·Space)로도 고를 수 있게 합니다
      <div
        key={key}
        role="radio"
        tabIndex={disabled ? -1 : 0}
        aria-checked={selected}
        aria-disabled={disabled}
        aria-label={`${t.letterPaper}: ${hidden ? "?" : paperNames[key]}`}
        onClick={() => !disabled && choosePaper(key)}
        onKeyDown={(e) => {
          if (disabled || (e.key !== "Enter" && e.key !== " ")) return;
          e.preventDefault();
          choosePaper(key);
        }}
        // 💡 snap-start: 옆으로 넘길 때 카드가 반쯤 잘린 채 멈추지 않고 카드 단위로 딱 맞춰 섭니다
        className={`relative flex shrink-0 cursor-pointer snap-start active:scale-95 flex-col items-center rounded-[10px] outline-none transition focus-visible:ring-2`}
        style={{ width: thumbW }}
      >
        <span
          className="relative block overflow-hidden rounded-[10px]"
          style={{
            width: thumbW,
            height: (thumbW * THUMB_H) / THUMB_W,
            boxShadow: selected
              ? `0 0 0 2px #ffffff, 0 0 0 4px ${UI_COLORS.navy}`
              : isPremium
                ? "0 0 0 1.5px #d9a93e"
                : "0 0 0 1px rgba(0,0,0,0.12)",
          }}
        >
          <PaperThumb paper={key} silhouette={hidden} width={thumbW} />
          {selected && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex size-6 items-center justify-center rounded-full shadow" style={{ backgroundColor: UI_COLORS.navy }}>
                <Check className="size-3.5 text-white" strokeWidth={3} aria-hidden="true" />
              </span>
            </span>
          )}
          {locked && !selected && (
            <span className="absolute bottom-1 right-1 flex size-4 items-center justify-center rounded-full bg-white/95 shadow-sm">
              <Lock className="size-2.5" strokeWidth={3} style={{ color: UI_COLORS.navy }} aria-hidden="true" />
            </span>
          )}
        </span>
      </div>
    );
  };

  return (
    <form
      className="relative flex min-h-0 flex-1 flex-col gap-3"
      onSubmit={(e) => {
        // 기본 동작(페이지 새로고침)을 막고, 우리가 정한 보내기만 실행합니다
        e.preventDefault();
        if (!canSend || needsUnlock) return;
        // "동작 줄이기"를 켠 사람에게는 연출 없이 바로 보냅니다
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) onSubmit(content, paper);
        else setSending(true);
      }}
    >
      {/* 임시 저장된 글로 시작했을 때의 안내. "처음부터"를 누르면 원래 상태로 돌아갑니다 */}
      {restored && !sending && (
        <div
          className="flex shrink-0 items-center justify-between gap-2 rounded-xl py-0.5 pl-3.5 pr-1 text-[13px]"
          style={{ backgroundColor: UI_COLORS.surface, color: UI_COLORS.muted }}
        >
          <p className="min-w-0 truncate">{t.letterDraftRestored}</p>
          <button
            type="button"
            onClick={() => {
              setContent(initial.content);
              setPaper(initial.paper);
              setRestored(false);
            }}
            className="flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-2.5 font-semibold transition active:bg-black/5"
            style={{ color: UI_COLORS.navy }}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            {t.letterDraftDiscard}
          </button>
        </div>
      )}

      {/* ── 편지지 ── 남는 높이를 모두 차지합니다 (flex-1) */}
      <div
        // 보내기를 누르면 편지지가 작게 접히며 사라집니다 (letter-fold는 app/globals.css에 있는 움직임 이름)
        // ⚠️ 움직임은 style이 아니라 클래스로 걸어야 합니다. 클래스에서 쓰이지 않는 움직임은 CSS에서 빠져 버립니다
        className={
          "relative flex min-h-56 flex-1 flex-col overflow-hidden rounded-[20px] border border-black/5 shadow-[0_2px_12px_rgba(20,26,54,0.08)] " +
          (sending ? "animate-[letter-fold_450ms_ease-in_forwards]" : "")
        }
        // 바탕 무늬 + 편지지마다 다른 여백·글자 색. --ph는 아래 입력칸의 안내 글자(placeholder) 색으로 쓰입니다
        ref={paperBox}
        style={{ ...look.background, padding: paperPadding, color: look.ink, "--ph": look.placeholder } as CSSProperties}
      >
        {/* 테두리·나뭇가지·뜨개 띠 같은 장식 그림 (PaperDecor.tsx) */}
        {paperHidden ? (
          // 실루엣: 장식 그림을 까맣게(brightness 0) 칠해 옅게만 보여 줍니다 (견본 카드의 실루엣과 같은 방식)
          // 💡 inert: 그림 안의 누르는 자리(종 울리기 등)가 눌리지 않게 막습니다 → 실루엣으로는 이펙트를 미리 볼 수 없습니다
          // 💡 [animation-play-state:paused]: 눈 내리기·반짝임 같은 움직임을 모두 멈춰, 한 장의 정지된 그림으로 보여 줍니다 (12.10 피드백)
          <span
            inert
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-25 [&_*]:[animation-play-state:paused]!"
            style={{ filter: "brightness(0)" }}
          >
            <span className="absolute left-0 top-0" style={decorLayer}>
              <PaperDecor paper={paper} />
            </span>
          </span>
        ) : (
          // 💡 이 층은 눌림을 막지 않습니다: 그림 속 누르는 자리(오르골 등)가 계속 눌려야 하기 때문입니다
          <span className="absolute left-0 top-0" style={decorLayer}>
            <PaperDecor paper={paper} />
          </span>
        )}
        {/* 방금 결제하고 돌아왔을 때 한 번만: 금가루가 가운데에서 퍼집니다 */}
        {premium?.justUnlocked && <UnlockBurst />}

        <p className="relative shrink-0 text-[15px] font-semibold" style={{ color: look.accentInk }}>
          {t.letterTo.replace("{name}", toName)}
        </p>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={t.letterInputPlaceholder}
          aria-label={t.letterInputPlaceholder}
          disabled={sending}
          // text-base(16px): 아이폰은 글자가 16px보다 작으면 입력할 때 화면을 확대해 버립니다
          className="relative mt-2 min-h-0 w-full flex-1 resize-none bg-transparent text-base outline-none placeholder:text-(--ph)"
          style={{
            lineHeight: `${LINE_HEIGHT}px`,
            // 글줄마다 밑줄: 한 줄 높이만큼 반복되는 가는 선. local = 글을 스크롤하면 줄도 같이 움직입니다
            backgroundImage: `repeating-linear-gradient(transparent 0 ${LINE_HEIGHT - 1}px, ${look.line} ${LINE_HEIGHT - 1}px ${LINE_HEIGHT}px)`,
            backgroundAttachment: "local",
          }}
        />
        <div className="relative flex shrink-0 items-end justify-between gap-3 pt-2">
          <p
            className={`text-xs tabular-nums ${check === "tooLong" ? "font-semibold" : ""}`}
            style={{ color: check === "tooLong" ? UI_COLORS.accent : look.muted }}
          >
            {length} / {LETTER_MAX_LENGTH}
          </p>
          <p className="text-[15px] font-semibold" style={{ color: look.accentInk }}>
            {t.letterFrom.replace("{name}", fromName)}
          </p>
        </div>
      </div>

      {/* ── 편지지 고르기 ── 큰 견본 카드를 가로 한 줄로: 무료 5종 → 유료 20종 (옆으로 넘김) */}
      {/* -mx-1: 선택 테두리가 잘리지 않게 여유를 줍니다 */}
      <div className="relative -mx-1 shrink-0">
        <div
          ref={paperRow}
          role="radiogroup"
          aria-label={t.letterPaper}
          onScroll={checkRowEnd}
          // px-1: 테두리 여유 / scroll-px-1: 넘긴 뒤 카드가 멈추는 자리도 같은 여유만큼 띄웁니다 / 스크롤 막대는 숨깁니다
          className="flex snap-x scroll-px-1 gap-2 overflow-x-auto px-1 pb-1 pt-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {PAPER_KEYS.map(paperCard)}
          {/* 유료 20종은 금색 테두리·자물쇠로 구분합니다 (따로 「限定」 표시는 두지 않음, 12.9 피드백) */}
          {premium && PREMIUM_PAPER_KEYS.map(paperCard)}
        </div>
        {/* 넘긴 뒤에는 왼쪽 끝도 흐리게 + ‹ : 누르면 이전 칸으로 돌아갑니다. 맨 앞에 오면 사라집니다 */}
        {!rowAtStart && (
          <button
            type="button"
            aria-label={t.paperRowPrev}
            onClick={() => pageRow(-1)}
            className="absolute inset-y-0 left-0 flex w-7 items-center justify-start transition active:opacity-60"
            style={{ background: "linear-gradient(to left, rgba(255,255,255,0), rgba(255,255,255,0.92) 60%)" }}
          >
            <ChevronLeft className="size-4" strokeWidth={2.6} style={{ color: UI_COLORS.navy }} aria-hidden="true" />
          </button>
        )}
        {/* 오른쪽 끝을 흰색으로 흐리게 + › : 끝까지 넘기면 사라집니다
            누르면 다음 칸으로 넘어갑니다 (12.10): 반쯤 걸친 카드가 맨 앞으로 오도록, 다 보이던 카드 수만큼 넘깁니다 */}
        {!rowAtEnd && (
          <button
            type="button"
            aria-label={t.paperRowNext}
            onClick={() => pageRow(1)}
            // 💡 type="button": 편지 쓰기 칸(form) 안이라, 이걸 안 쓰면 누를 때 편지가 보내져 버립니다
            className="absolute inset-y-0 right-0 flex w-7 items-center justify-end transition active:opacity-60"
            style={{ background: "linear-gradient(to right, rgba(255,255,255,0), rgba(255,255,255,0.92) 60%)" }}
          >
            <ChevronRight className="size-4" strokeWidth={2.6} style={{ color: UI_COLORS.navy }} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* 안내 한 줄: 평소에는 "크리스마스까지 못 읽어요", 글이 너무 길면 경고 */}
      <p
        role="status"
        className="flex shrink-0 items-center gap-1.5 px-1 text-xs"
        style={{ color: check === "tooLong" ? UI_COLORS.accent : UI_COLORS.muted }}
      >
        {check === "tooLong" ? (
          <span className="font-semibold">{t.letterTooLong.replace("{max}", String(LETTER_MAX_LENGTH))}</span>
        ) : canRedeem && codeOpen && codeError ? (
          <span className="font-semibold" style={{ color: UI_COLORS.accent }}>
            {codeError}
          </span>
        ) : (
          <>
            <Lock className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{t.letterLockNote}</span>
          </>
        )}
        {canRedeem && !codeOpen && (
          <button
            type="button"
            onClick={() => setCodeOpen(true)}
            className="ml-auto shrink-0 font-semibold underline underline-offset-2"
            style={{ color: UI_COLORS.muted }}
          >
            {t.promoEnter}
          </button>
        )}
      </p>

      {canRedeem && codeOpen ? (
        // 쿠폰 코드 입력: 결제 버튼과 같은 높이 (편지 전체가 form이라 Enter는 직접 받아 보내기를 막습니다)
        <div className="flex h-13 shrink-0 items-center gap-2">
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setCodeError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void submitCode();
              }
            }}
            placeholder={t.promoPlaceholder}
            aria-label={t.promoEnter}
            maxLength={32}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            className="h-full min-w-0 flex-1 rounded-2xl border border-[#d9dbe5] bg-white px-4 text-[15px] font-semibold tracking-wider uppercase outline-none focus:border-[#232b52]"
          />
          <button
            type="button"
            disabled={redeeming || !code.trim()}
            onClick={() => void submitCode()}
            className="flex h-full shrink-0 items-center justify-center rounded-2xl px-5 text-[15px] font-semibold transition active:scale-[0.98] disabled:opacity-50"
            style={{ background: "linear-gradient(135deg, #f2c75c, #d99a2b)", color: "#4a2f05" }}
          >
            {t.promoApply}
          </button>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => {
              setCodeOpen(false);
              setCodeError(null);
            }}
            className="flex size-10 shrink-0 items-center justify-center rounded-full"
            style={{ color: UI_COLORS.muted }}
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      ) : needsUnlock && premium.comingSoon ? (
        // 결제 준비 중: 결제 버튼과 같은 자리·모양이지만 누를 수 없습니다 (편지지 미리 보기만 가능)
        <button
          type="button"
          disabled
          className={`${PRIMARY_BUTTON} shrink-0`}
          style={{ background: "linear-gradient(135deg, #f2c75c, #d99a2b)", color: "#4a2f05" }}
        >
          <Lock className="size-4" strokeWidth={2.6} aria-hidden="true" />
          {t.paperComingSoon}
        </button>
      ) : needsUnlock ? (
        // 결제 버튼: 보내기 버튼과 같은 자리·같은 크기 → 잠긴 편지지를 골라도 편지지 높이가 바뀌지 않습니다 (12.9 피드백)
        // 쓰던 글은 부모가 임시 저장해 두고 Stripe 결제 화면으로 넘어갑니다
        <button
          type="button"
          disabled={premium.buying}
          onClick={() => premium.onBuy(content, paper)}
          className={`${PRIMARY_BUTTON} shrink-0`}
          style={{ background: "linear-gradient(135deg, #f2c75c, #d99a2b)", color: "#4a2f05" }}
        >
          <Lock className="size-4" strokeWidth={2.6} aria-hidden="true" />
          {t.paperUnlockButton.replace("{price}", t.paperPrice)}
        </button>
      ) : (
        <button type="submit" disabled={!canSend} className={`${PRIMARY_BUTTON} shrink-0`}>
          <Send className="size-4" aria-hidden="true" />
          {mode === "edit" ? t.letterEdit : t.letterSend}
        </button>
      )}

      {/* ── 보내기 연출: 봉투가 나타나 아래(우체통 쪽)로 들어갑니다 ── */}
      {sending && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" role="status" aria-label={t.letterSending}>
          <div
            className="relative h-24 w-36 animate-[envelope-send_1300ms_cubic-bezier(0.5,0,0.7,0.4)_forwards] overflow-hidden rounded-2xl bg-white shadow-[0_12px_32px_rgba(20,26,54,0.28)]"
          >
            {/* 봉투 몸통의 옅은 색과 뚜껑(세모) */}
            <span className="absolute inset-0" style={{ backgroundColor: look.swatch, opacity: 0.35 }} />
            <span
              className="absolute inset-x-0 top-0 h-14"
              style={{ backgroundColor: look.swatch, clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
            />
            {/* 봉인 스티커 */}
            <span
              className="absolute left-1/2 top-11 size-5 -translate-x-1/2 rounded-full ring-2 ring-white"
              style={{ backgroundColor: UI_COLORS.accent }}
            />
          </div>
        </div>
      )}
    </form>
  );
}

/** 금가루 한 알의 날아갈 방향 (일정한 값이라 화면을 다시 그려도 모양이 같습니다) */
const BURST = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const dist = 90 + (i % 3) * 40;
  return { dx: Math.round(Math.cos(angle) * dist), dy: Math.round(Math.sin(angle) * dist), delay: (i % 4) * 60, size: 6 + (i % 3) * 3 };
});

/** 결제 직후 한 번 반짝이는 금가루 (1.4초 뒤 사라짐). 움직임은 transform·opacity만 바꿔 가볍습니다 */
function UnlockBurst() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
      <style>{`@keyframes lf-burst { 0% { transform: translate(0, 0) scale(0); opacity: 0; } 20% { opacity: 1; } 100% { transform: translate(var(--dx), var(--dy)) scale(1); opacity: 0; } }`}</style>
      {BURST.map((b, i) => (
        <span
          key={i}
          className="absolute left-1/2 top-1/3 block rotate-45"
          style={
            {
              width: b.size,
              height: b.size,
              marginLeft: -b.size / 2,
              background: i % 2 ? "#ffd970" : "#fff3c2",
              boxShadow: "0 0 8px rgba(255,210,90,0.9)",
              "--dx": `${b.dx}px`,
              "--dy": `${b.dy}px`,
              animation: `lf-burst 1.4s cubic-bezier(0.2,0.7,0.3,1) ${b.delay}ms both`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
