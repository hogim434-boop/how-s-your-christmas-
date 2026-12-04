"use client";

// "스토리로 편지 받기" 창입니다. (안 B, 12.3)
// 내 편지 링크(/to/코드)를 만들고, 인스타 스토리에 올릴 이미지를 만들어 공유 창을 엽니다.
//
// 💡 인스타그램은 다른 앱이 스토리에 "링크"를 직접 넣는 것을 허락하지 않습니다.
//    그래서 버튼 한 번에 ① 링크를 복사하고 ② 이미지 공유 창을 열어 주고,
//    사용자가 스토리 화면에서 "스티커 → 링크"에 붙여 넣도록 3줄로 안내합니다.
// 💡 navigator.share({ files }): 휴대폰의 "공유하기" 창을 여는 브라우저 기능. 아이폰·안드로이드에서는 인스타그램이 목록에 나옵니다.
//    이 기능이 없는 브라우저(대부분의 컴퓨터)는 이미지 저장 + 링크 복사로 대신합니다.

import { useContext, useEffect, useRef, useState } from "react";
import { Copy, Download, Loader2 } from "lucide-react";
import Overlay from "@/components/overlay/Overlay";
import { InstagramIcon } from "@/components/ui/InstagramIcon";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/styles";
import { LocaleContext, useMessages } from "@/i18n/LocaleContext";
import { fetchMyStoryCode, recordStoryShare, storyUrl } from "@/lib/guest/store";
import { buildStoryImage } from "@/lib/guest/storyImage";
import { UI_COLORS } from "@/lib/village/theme";
import { HouseLevelPicture } from "./HouseLevelPicture";

interface StoryShareSheetProps {
  open: boolean;
  onClose: () => void;
  villageId: string;
  /** 연습용 마을이면 진짜 링크를 만들지 않습니다 */
  isDemo: boolean;
  /** 지금 내 집 단계 (이미지 속 집 그림) */
  level: number;
  /** 화면 아래 짧은 안내 띄우기 */
  onToast: (message: string) => void;
}

/** 연습용 마을의 가짜 코드 (주소 모양만 보여 주기 위한 값) */
const DEMO_CODE = "demo00000000";

type Ready = { code: string; file: File; previewUrl: string };

export function StoryShareSheet({ open, onClose, villageId, isDemo, level, onToast }: StoryShareSheetProps) {
  const t = useMessages();
  const locale = useContext(LocaleContext);
  const houseRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [failed, setFailed] = useState(false);
  // 다시 시도를 누를 때마다 바뀌는 번호 (이 값이 바뀌면 아래 준비 과정을 다시 합니다)
  const [attempt, setAttempt] = useState(0);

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
        const file = await buildStoryImage(svg, { headline: t.storyImageHeadline, sub: t.storyImageSub, sticker: t.storyImageSticker, appName: t.appName }, fontFamily);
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
    };
  }, [open, isDemo, villageId, level, attempt, t.storyImageHeadline, t.storyImageSub, t.storyImageSticker, t.appName]);

  const link = ready ? storyUrl(window.location.origin, ready.code, locale) : "";

  function record() {
    if (!isDemo) void recordStoryShare(villageId).catch(() => {});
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
    record();
    try {
      await navigator.clipboard.writeText(link);
      onToast(t.storyLinkCopied);
    } catch {
      onToast(t.inviteCopyFailed);
    }
  }

  async function share() {
    if (!ready) return;
    record();
    // ⚠️ 공유 창은 "버튼을 누른 그 순간"에만 열 수 있어서, 복사를 기다리지 않고 복사·공유를 동시에 시작합니다
    const copying = navigator.clipboard?.writeText(link).catch(() => {});
    const data = { files: [ready.file] };
    if (typeof navigator.share === "function" && navigator.canShare?.(data)) {
      try {
        await navigator.share(data);
      } catch {
        // 사용자가 공유 창을 닫은 경우 등: 따로 알릴 필요 없음
      }
      await copying;
      return;
    }
    // 바로 공유할 수 없는 브라우저: 이미지를 저장하고 안내합니다
    await copying;
    saveImage();
    onToast(t.storyShareUnsupported);
  }

  return (
    <Overlay open={open} onClose={onClose} title={t.storyShare}>
      <div className="flex flex-col gap-4" style={{ color: UI_COLORS.navy }}>
        <p className="text-sm" style={{ color: UI_COLORS.muted }}>
          {t.storyShareDesc}
        </p>

        {/* 이미지에 넣을 집 그림. 화면에는 보이지 않고, 이미지로 옮겨 그리는 데만 씁니다 */}
        <div ref={houseRef} className="hidden" aria-hidden="true">
          <HouseLevelPicture level={level} />
        </div>

        {/* 공유 이미지 미리보기 */}
        <div className="mx-auto flex aspect-[9/16] w-40 items-center justify-center overflow-hidden rounded-2xl" style={{ backgroundColor: "#1d2547" }}>
          {ready ? (
            // eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 방금 만든 이미지(blob 주소)라 next/image로 최적화할 수 없습니다
            <img src={ready.previewUrl} alt={t.storyImageHeadline} className="size-full object-cover" />
          ) : failed ? (
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="px-3 text-center text-xs text-white/80 underline">
              {t.storyLoadFailed}
            </button>
          ) : (
            <Loader2 className="size-6 animate-spin text-white/70" aria-hidden="true" />
          )}
        </div>

        {/* 올리는 방법 3줄 */}
        <ol className="flex flex-col gap-1.5 rounded-2xl p-4 text-sm" style={{ backgroundColor: UI_COLORS.surface }}>
          {[t.storyStep1, t.storyStep2, t.storyStep3].map((step, i) => (
            <li key={i} className="flex gap-2">
              <span className="font-bold tabular-nums">{i + 1}.</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        {isDemo && (
          <p className="text-center text-xs" style={{ color: UI_COLORS.muted }}>
            {t.storyDemo}
          </p>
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
