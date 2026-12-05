"use client";

// "스토리로 편지 받기" 창입니다. (안 B, 12.3)
// 내 편지 링크(/to/코드)를 만들고, 인스타 스토리에 올릴 이미지를 만들어 공유 창을 엽니다.
//
// 🖼️ 이미지는 마을 3D 화면에서 찍은 내 집 사진 + 제목 + 링크 스티커 자리 (12.4 A안, lib/guest/storyImage.ts · village/StoryCapture.tsx)
// 💡 인스타그램은 다른 앱이 스토리에 "링크"를 직접 넣는 것을 허락하지 않습니다.
//    그래서 버튼 한 번에 ① 링크를 복사하고 ② 이미지 공유 창을 열어 주고,
//    사용자가 스토리 화면에서 "스티커 → 링크"에 붙여 넣도록 3줄로 안내합니다.
// 💡 navigator.share({ files }): 휴대폰의 "공유하기" 창을 여는 브라우저 기능. 아이폰·안드로이드에서는 인스타그램이 목록에 나옵니다.
//    이 기능이 없는 브라우저(대부분의 컴퓨터)는 이미지 저장 + 링크 복사로 대신합니다.

import { useContext, useEffect, useRef, useState, type MutableRefObject } from "react";
import { Copy, Download, Link2, Loader2, Star } from "lucide-react";
import Overlay from "@/components/overlay/Overlay";
import { InstagramIcon } from "@/components/ui/InstagramIcon";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/styles";
import { LocaleContext, useMessages } from "@/i18n/LocaleContext";
import type { Locale } from "@/i18n/messages";
import { GUEST_LEVEL_THRESHOLDS, guestLevel, lettersToNextLevel } from "@/lib/guest/levels";
import { fetchMyGuestLetters, fetchMyStoryCode, recordStoryShare, storyUrl } from "@/lib/guest/store";
import { buildStoryImage } from "@/lib/guest/storyImage";
import { UI_COLORS } from "@/lib/village/theme";
import { HouseLevelPicture } from "./HouseLevelPicture";
import type { StoryCaptureFn } from "@/components/village/StoryCapture";
import { Sentences } from "@/components/ui/Sentences";

interface StoryShareSheetProps {
  open: boolean;
  onClose: () => void;
  villageId: string;
  /** 연습용 마을이면 진짜 링크를 만들지 않습니다 */
  isDemo: boolean;
  /** 지금 내 집 단계 (이미지 속 집 그림) */
  level: number;
  /** 지금까지 받은 편지 수 (마을 편지 + 마을 밖 편지, 진행률 막대에 씁니다) */
  count: number;
  /** 커플 마을이면 "마을 편지" 대신 "연인 편지"라고 적습니다 */
  couple?: boolean;
  /** 마을 3D 화면에서 내 집 사진을 찍는 함수 (12.4 A안). 비어 있으면 집 그림(SVG)으로 대신합니다 */
  captureRef?: MutableRefObject<StoryCaptureFn | null>;
  /** 화면 아래 짧은 안내 띄우기 */
  onToast: (message: string) => void;
}

/** 연습용 마을의 가짜 코드 (주소 모양만 보여 주기 위한 값) */
const DEMO_CODE = "demo00000000";

type Ready = { code: string; file: File; previewUrl: string };

/**
 * 진행률 카드 문구 (12.4 2차 디자인)
 * 💡 messages.ts에 새 이름을 넣으면 다른 작업 중인 영어 문구 파일(messagesEn.ts)의 모양 검사가 깨져서 여기에 둡니다
 */
const PROGRESS_TEXT: Record<Locale, { received: string; next: string; done: string; village: string; partner: string; story: string; sub: string; unit: string }> = {
  ja: { received: "届いた手紙", next: "次のレベルまで あと{n}通", done: "飾りがすべてそろいました", village: "村から", partner: "恋人から", story: "村の外から", sub: "ストーリーにリンクを貼るだけでOK", unit: "{n}通" },
  ko: { received: "받은 편지", next: "다음 레벨까지 {n}통", done: "모든 꾸미기를 받았어요", village: "마을 편지", partner: "연인 편지", story: "마을 밖", sub: "스토리에 링크 하나만 올리면 돼요", unit: "{n}통" },
  en: { received: "Letters received", next: "{n} more to the next level", done: "Your house is fully upgraded", village: "Village", partner: "Partner", story: "Outside", sub: "Just add your link to your Story", unit: "{n}" },
};

/** 진행률 막대 색: 마을(또는 연인) 편지 = 남색, 스토리(마을 밖) 편지 = 인스타 느낌의 분홍→주황 */
const STORY_BAR = "linear-gradient(90deg, #e1306c, #f77737)";

/**
 * "스토리에 올리기"를 누른 뒤 보여 줄 안내 (12.4 사용자 요청)
 * 💡 인스타그램은 링크 스티커를 미리 붙여 줄 수 없어서, 사용자가 스토리 화면에서 직접 붙여 넣어야 합니다.
 *    인스타에서 돌아왔을 때도 보이도록 창 안에 남겨 두고(창을 닫으면 사라짐), 화면 아래 알림으로도 한 번 띄웁니다.
 */
/** 큰 버튼 바로 위 말풍선: 누르면 링크가 저절로 복사된다는 것 (12.4 사용자 요청: 3단계 설명은 그냥 지나치기 쉬워서 강조) */
const AUTO_COPY_NOTE: Record<Locale, string> = {
  ja: "タップすると、リンクが自動でコピーされます",
  ko: "누르면 링크가 자동으로 복사돼요",
  en: "Tapping copies your link automatically",
};

const PASTE_HINT: Record<Locale, { title: string; body: string }> = {
  ja: { title: "リンクをコピーしました", body: "ストーリーの「リンク」スタンプに貼り付けてください" },
  ko: { title: "링크가 복사돼 있어요", body: "스토리 화면에서 스티커 → 링크에 붙여 넣어 주세요" },
  en: { title: "Link copied", body: "Paste it into the Link sticker on your Story" },
};

/** 막대 끝 = 마지막 단계 통수 (10통) */
const LAST_THRESHOLD = GUEST_LEVEL_THRESHOLDS[GUEST_LEVEL_THRESHOLDS.length - 1];

/** 마지막 10통 별 색 / 그 아래 글자 색 (흰 바탕에서 읽히게 조금 진하게) */
const GOAL_GOLD = "#e8aa28";
const GOAL_GOLD_TEXT = "#c98a12";

/**
 * 받은 통수 → 막대 위 자리(0~100). 단계 사이를 같은 간격으로 나누고, 단계 안에서는 고르게 채웁니다.
 * 예) 0통 0, 3통 20, 4통 30, 5통 40, 9통 80, 10통 100
 */
function barSpot(count: number): number {
  const stops = [0, ...GUEST_LEVEL_THRESHOLDS];
  const step = 100 / GUEST_LEVEL_THRESHOLDS.length;
  for (let i = 1; i < stops.length; i++) {
    if (count <= stops[i]) return (i - 1 + (count - stops[i - 1]) / (stops[i] - stops[i - 1])) * step;
  }
  return 100;
}

export function StoryShareSheet({ open, onClose, villageId, isDemo, level, count, couple = false, captureRef, onToast }: StoryShareSheetProps) {
  const t = useMessages();
  const locale = useContext(LocaleContext);
  const houseRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [failed, setFailed] = useState(false);
  // 다시 시도를 누를 때마다 바뀌는 번호 (이 값이 바뀌면 아래 준비 과정을 다시 합니다)
  const [attempt, setAttempt] = useState(0);
  // 마을 밖(스토리 링크)으로 받은 편지 수. null = 아직 모름 (불러오는 동안은 막대를 한 색으로)
  const [storyCount, setStoryCount] = useState<number | null>(null);
  // 창이 열릴 때마다 다시 셉니다 (연습용 마을은 진짜 편지가 없어서, 모습을 보여 주려고 합계의 절반을 스토리 편지로 칩니다)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const counting = isDemo ? Promise.resolve(Math.floor(count / 2)) : fetchMyGuestLetters(villageId).then((list) => list?.length ?? null);
    void counting.then((n) => {
      if (!cancelled) setStoryCount(n);
    });
    return () => {
      cancelled = true;
    };
  }, [open, isDemo, villageId, count]);
  // 링크를 복사했는지 (true면 "붙여 넣어 주세요" 안내를 창 안에 보여 줌)
  const [copied, setCopied] = useState(false);

  // 창이 열리면: 링크 코드 받기 → 공유 이미지 그리기 (닫히거나 중간에 바뀌면 결과를 버립니다)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let previewUrl: string | null = null;
    (async () => {
      try {
        const code = isDemo ? DEMO_CODE : await fetchMyStoryCode(villageId);
        const svg = houseRef.current?.querySelector("svg");
        if (!code || !svg) throw new Error("준비 실패");
        const fontFamily = getComputedStyle(document.body).fontFamily || "sans-serif";
        // 내 집 3D 사진 (못 찍으면 null → 집 그림으로 대신)
        const photo = (await captureRef?.current?.().catch(() => null)) ?? null;
        if (cancelled) return;
        const file = await buildStoryImage(photo, svg, { headline: t.storyImageHeadline, sub: t.storyImageSub, sticker: t.storyImageSticker, appName: t.appName }, fontFamily);
        if (cancelled) return;
        previewUrl = URL.createObjectURL(file);
        setReady({ code, file, previewUrl });
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      // 미리보기 그림이 쓰던 메모리를 돌려줍니다
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setReady(null);
      // 창을 닫으면 "붙여 넣어 주세요" 안내도 처음 상태로
      setCopied(false);
    };
  }, [open, isDemo, villageId, level, captureRef, attempt, t.storyImageHeadline, t.storyImageSub, t.storyImageSticker, t.appName]);

  const link = ready ? storyUrl(window.location.origin, ready.code, locale) : "";
  const pasteHint = PASTE_HINT[locale];

  // kind: 어느 버튼을 눌렀는지 (share = 공유 버튼, copy = 링크 복사) → 관리용 표에서 따로 셉니다
  function record(kind: "share" | "copy") {
    if (!isDemo) void recordStoryShare(villageId, kind).catch(() => {});
  }

  function saveImage() {
    if (!ready) return;
    const a = document.createElement("a");
    a.href = ready.previewUrl;
    a.download = ready.file.name;
    a.click();
  }

  async function copyLink() {
    if (!ready) return;
    record("copy");
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      onToast(t.storyLinkCopied);
    } catch {
      onToast(t.inviteCopyFailed);
    }
  }

  async function share() {
    if (!ready) return;
    record("share");
    // ⚠️ 공유 창은 "버튼을 누른 그 순간"에만 열 수 있어서, 복사를 기다리지 않고 복사·공유를 동시에 시작합니다
    // copying: 복사에 성공하면 true
    const copying = navigator.clipboard?.writeText(link).then(
      () => true,
      () => false,
    ) ?? Promise.resolve(false);
    const data = { files: [ready.file] };
    if (typeof navigator.share === "function" && navigator.canShare?.(data)) {
      let sharedOk = false;
      try {
        await navigator.share(data);
        sharedOk = true;
      } catch {
        // 사용자가 공유 창을 닫은 경우 등: 따로 알릴 필요 없음
      }
      // 공유를 마치고 돌아왔고 링크도 복사돼 있으면: "스티커 → 링크에 붙여 넣기" 안내
      if ((await copying) && sharedOk) {
        setCopied(true);
        onToast(pasteHint.body);
      }
      return;
    }
    // 바로 공유할 수 없는 브라우저: 이미지를 저장하고 안내합니다
    if (await copying) setCopied(true);
    saveImage();
    onToast(t.storyShareUnsupported);
  }

  const progress = PROGRESS_TEXT[locale];
  const shownCount = Math.max(0, Math.floor(count));
  const left = lettersToNextLevel(shownCount);
  // 합계 = 마을(연인) 편지 + 스토리 편지. 집 단계는 합계로 정해지고, 막대 안에서 색으로만 나눠 보여 줍니다 (12.4 사용자 선택 3안)
  // ⚠️ 스토리 편지는 "이 마을의 스토리 링크"로 받은 것만 셉니다. 여러 마을에 사는 사람이 다른 마을 링크로 받은 편지는 마을 편지 쪽에 들어갑니다 (드문 경우라 그대로 둠)
  const storyPart = Math.min(storyCount ?? 0, shownCount);
  const villagePart = shownCount - storyPart;
  // 막대 위 자리(0~100): 통수 그대로가 아니라 "단계마다 같은 간격"(3통 20%, 5통 40% … 10통 100%).
  //   통수 그대로 그리면 9통(90%)과 10통(100%)이 붙어 마지막 10통 자리가 좁아서 (12.4 사용자 요청: 10통도 보이게)
  const spot = (n: number) => barSpot(Math.min(Math.max(n, 0), LAST_THRESHOLD));
  const percent = (n: number) => `${spot(n)}%`;
  const reachedAll = shownCount >= LAST_THRESHOLD;

  return (
    <Overlay open={open} onClose={onClose} title={t.storyShare}>
      <div className="flex flex-col gap-4" style={{ color: UI_COLORS.navy }}>
        {/* ① 진행률 카드: 받은 편지 수 + 단계 + 막대 (막대 위 점 = 집이 바뀌는 통수 3·5·7·9·10) */}
        <div className="rounded-2xl p-4" style={{ backgroundColor: UI_COLORS.surface }}>
          <div className="flex items-baseline justify-between">
            <p className="text-xs font-semibold" style={{ color: UI_COLORS.muted }}>
              {progress.received}
            </p>
            <p className="text-xs font-bold tabular-nums" style={{ color: UI_COLORS.accent }}>
              Lv.{guestLevel(shownCount)}
            </p>
          </div>
          <p className="mt-0.5 text-2xl font-bold tabular-nums">
            {shownCount}
            <span className="ml-0.5 text-sm font-semibold" style={{ color: UI_COLORS.muted }}>
              {" "}/ {LAST_THRESHOLD}
            </span>
          </p>
          <div className="relative mt-3 h-1.5 overflow-visible rounded-full bg-[#dfe2ec]">
            {/* 한 막대 안에 이어 칠하기: 왼쪽 남색 = 마을(연인) 편지, 그 뒤 분홍 = 스토리 편지 */}
            <div className="absolute inset-y-0 left-0 flex overflow-hidden rounded-full" style={{ width: percent(shownCount) }}>
              <div className="h-full transition-[width] duration-500 motion-reduce:transition-none" style={{ width: shownCount ? `${(spot(villagePart) / spot(shownCount)) * 100}%` : 0, backgroundColor: UI_COLORS.navy }} />
              <div className="h-full flex-1" style={{ background: STORY_BAR }} />
            </div>
            {GUEST_LEVEL_THRESHOLDS.slice(0, -1).map((need) => (
              <span
                key={need}
                aria-hidden="true"
                className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
                style={{ left: percent(need), backgroundColor: shownCount >= need ? UI_COLORS.navy : "#c3c8d6" }}
              />
            ))}
            {/* 마지막 10통 = 금색 별 (살짝만 화려하게: 다 모으면 빛이 번짐) */}
            <Star
              aria-hidden="true"
              className="absolute left-full top-1/2 size-[18px] -translate-x-1/2 -translate-y-1/2"
              strokeWidth={1.5}
              style={{
                color: GOAL_GOLD,
                fill: reachedAll ? GOAL_GOLD : "#f6e3ad",
                filter: reachedAll ? "drop-shadow(0 0 4px rgba(232,170,40,0.85))" : "drop-shadow(0 0 1px rgba(255,255,255,1))",
              }}
            />
          </div>
          {/* 단계마다 필요한 편지 통수 (12.4 사용자 요청): 점 아래 3통·5통·7통·9통, 별 아래 금색 10통 */}
          <div aria-hidden="true" className="relative mt-1.5 h-3.5 text-[10px] font-semibold tabular-nums">
            {GUEST_LEVEL_THRESHOLDS.map((need) => (
              <span
                key={need}
                className={"absolute top-0 -translate-x-1/2" + (need === LAST_THRESHOLD ? " font-extrabold" : "")}
                style={{
                  left: percent(need),
                  color: need === LAST_THRESHOLD ? GOAL_GOLD_TEXT : shownCount >= need ? UI_COLORS.navy : "#a3a9bb",
                }}
              >
                {progress.unit.replace("{n}", String(need))}
              </span>
            ))}
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs" style={{ color: UI_COLORS.muted }}>
            <p>{left === null ? progress.done : progress.next.replace("{n}", String(left))}</p>
            {/* 색 설명: ● 마을 편지 3 · ● 스토리 2 */}
            {storyCount !== null && (
              <p className="flex shrink-0 items-center gap-2.5 tabular-nums">
                <span className="flex items-center gap-1">
                  <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: UI_COLORS.navy }} />
                  {couple ? progress.partner : progress.village} {villagePart}
                </span>
                <span className="flex items-center gap-1">
                  <span aria-hidden="true" className="size-2 rounded-full" style={{ background: STORY_BAR }} />
                  {progress.story} {storyPart}
                </span>
              </p>
            )}
          </div>
        </div>

        {/* ② 흐름: 창 이름 "내 집 업그레이드" → 진행률(얼마나 남았나) → "편지를 더 받으려면 스토리에" (12.4 사용자 요청) */}
        {/* 12.4 사용자 선택 A안: 인스타보다 "마을 밖 친구들"이 주인공인 말투 (스토리는 방법으로만) */}
        <div className="-mb-1 px-1 leading-snug">
          <p className="text-sm font-semibold">{t.storyShareDesc}</p>
          <p className="mt-0.5 text-xs" style={{ color: UI_COLORS.muted }}>
            {progress.sub}
          </p>
        </div>

        {/* 3D 사진을 못 찍었을 때 대신 넣을 집 그림 (화면에는 안 보임). 꾸민 모습은 스포라서 항상 0단계 (12.4) */}
        <div ref={houseRef} className="hidden" aria-hidden="true">
          <HouseLevelPicture level={0} />
        </div>

        {/* ② 미리보기(왼쪽) + 올리는 방법 3단계(오른쪽, 세로 줄로 이은 번호) */}
        <div className="flex items-center gap-4">
          <div className="flex aspect-[9/16] w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-md" style={{ backgroundColor: "#0d1330" }}>
            {ready ? (
              // eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 방금 만든 이미지(blob 주소)라 next/image로 최적화할 수 없습니다
              <img src={ready.previewUrl} alt={t.storyImageHeadline} className="size-full object-cover" />
            ) : failed ? (
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="px-2 text-center text-[11px] text-white/80 underline">
                <Sentences text={t.storyLoadFailed} />
              </button>
            ) : (
              <Loader2 className="size-5 animate-spin text-white/70" aria-hidden="true" />
            )}
          </div>
          <ol className="flex flex-col">
            {[t.storyStep1, t.storyStep2, t.storyStep3].map((step, i, all) => (
              <li key={i} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundColor: UI_COLORS.navy }}>
                    {i + 1}
                  </span>
                  {i < all.length - 1 && <span aria-hidden="true" className="my-1 w-px flex-1 bg-[#d5d8e3]" />}
                </div>
                <p className={`pt-0.5 text-sm font-medium leading-snug ${i < all.length - 1 ? "pb-4" : ""}`}>{step}</p>
              </li>
            ))}
          </ol>
        </div>

        {/* 링크를 복사한 뒤: 스토리 화면에서 할 마지막 한 가지 (인스타에서 돌아와도 남아 있음) */}
        {copied && (
          <div role="status" className="flex items-start gap-3 rounded-2xl border p-3.5" style={{ borderColor: "#f1c3cb", backgroundColor: "#fdf1f3" }}>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: UI_COLORS.accent }}>
              <Link2 className="size-4" aria-hidden="true" />
            </span>
            <div className="text-sm leading-snug">
              <p className="font-bold">{pasteHint.title}</p>
              <p className="mt-0.5" style={{ color: UI_COLORS.muted }}>
                {pasteHint.body}
              </p>
            </div>
          </div>
        )}

        {isDemo && (
          <p className="text-center text-xs" style={{ color: UI_COLORS.muted }}>
            {t.storyDemo}
          </p>
        )}

        {/* 말풍선: 아래 버튼을 가리키는 꼬리 달린 분홍 알약. 복사한 뒤에는 위의 붙여 넣기 안내가 대신하므로 숨김 */}
        {!copied && (
          <div className="-mb-1 flex justify-center">
            <p
              className="relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white shadow-sm"
              style={{ backgroundColor: UI_COLORS.accent }}
            >
              <Link2 className="size-3.5" aria-hidden="true" />
              {AUTO_COPY_NOTE[locale]}
              {/* 아래쪽 꼬리 (네모를 45도 돌려 반만 보이게) */}
              <span
                aria-hidden="true"
                className="absolute -bottom-1 left-1/2 size-2.5 -translate-x-1/2 rotate-45"
                style={{ backgroundColor: UI_COLORS.accent }}
              />
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={share}
          disabled={!ready}
          className={PRIMARY_BUTTON}
          // 인스타그램 느낌의 색 (보라 → 분홍 → 주황)
          style={{ background: ready ? "linear-gradient(90deg, #7b3fe4, #e1306c, #f77737)" : undefined }}
        >
          <InstagramIcon className="size-5" aria-hidden="true" />
          {t.storyShareButton}
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={copyLink} disabled={!ready} className={SECONDARY_BUTTON}>
            <Copy className="size-4" aria-hidden="true" />
            {t.storyCopyLink}
          </button>
          <button type="button" onClick={saveImage} disabled={!ready} className={SECONDARY_BUTTON}>
            <Download className="size-4" aria-hidden="true" />
            {t.storySaveImage}
          </button>
        </div>
      </div>
    </Overlay>
  );
}
