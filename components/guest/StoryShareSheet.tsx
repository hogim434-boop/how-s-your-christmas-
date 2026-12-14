"use client";

// "내 집 업그레이드" 창입니다. 마을 밖 친구들에게 내 편지 링크(/to/코드)를 보내, 편지를 더 받게 합니다.
//
// 🎨 12.5 B안 (공유 아이콘 줄): 실제 앱들의 공유 화면(TikTok·YouTube·아이폰 공유 창)처럼
//    ① 집 카드 + 레벨 진행률 → ② 한 줄 설명 → ③ 동그란 앱 아이콘 줄 → ④ 스티커 안내 → ⑤ 링크 칸
//    설명 글은 꼭 필요한 것만 남겼습니다 (사용자 확정 문구).
//
// 🎁 레벨 진행률: 막대 위에 Lv.1~5 선물 상자, 아래에 "무엇이 생기는지"를 글로만 적습니다 (꾸민 집 그림은 스포라서 안 보여 줌).
//    다음 단계 상자는 가끔 흔들리고 「あと1通！」 말풍선이 뜹니다. 마지막 Lv.5는 금색 별.
//    막대는 한 줄에 두 색: 남색 = 마을(연인) 편지, 분홍 = 마을 밖 편지 (합쳐서 집 단계가 정해짐)
//
// 📮 LINE: 공식 공유 주소로 링크를 대화방에 바로 보냅니다 (12.5: 미리보기 카드에 설명이 떠서 글은 뺌) (LINE 안에서는 링크를 바로 누를 수 있음, 12.5 A안)
// 📸 스토리: 💡 인스타그램은 다른 앱이 스토리에 "링크"를 직접 넣는 것을 허락하지 않습니다.
//    그래서 누르면 ① 링크를 복사하고 ② 이미지 공유 창을 열어 주고, 사용자가 "링크 스티커"에 붙여 넣도록 안내합니다.
// 💡 navigator.share: 휴대폰의 "공유하기" 창을 여는 브라우저 기능. 없는 브라우저(대부분의 컴퓨터)는 저장·복사로 대신합니다.
// 🖼️ 공유 이미지는 마을 3D 화면에서 찍은 내 집 사진 + 제목 + 링크 스티커 자리 (lib/guest/storyImage.ts · village/StoryCapture.tsx)

import { useContext, useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from "react";
import { Download, Ellipsis, Gift, Link2, Loader2, MessageCircle, Star } from "lucide-react";
import { KakaoSdkScript } from "@/components/kakao/KakaoSdkScript";
import Overlay from "@/components/overlay/Overlay";
import { InstagramIcon } from "@/components/ui/InstagramIcon";
import { LocaleContext, useMessages } from "@/i18n/LocaleContext";
import type { Locale } from "@/i18n/messages";
import { GUEST_LEVEL_THRESHOLDS, lettersToNextLevel } from "@/lib/guest/levels";
import { fetchMyGuestLetters, fetchMyStoryCode, recordStoryShare, storyUrl, type StoryShareKind } from "@/lib/guest/store";
import { buildStoryImage } from "@/lib/guest/storyImage";
import { readyKakaoSdk } from "@/lib/kakao/sdk";
import { lineShareUrl } from "@/lib/village/invite";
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
  /** 지금 내 집 단계 (집 카드의 그림·이름) */
  level: number;
  /** 지금까지 받은 편지 수 (마을 편지 + 마을 밖 편지, 진행률 막대에 씁니다) */
  count: number;
  /** 커플 마을이면 "마을 편지" 대신 "연인 편지"라고 적습니다 */
  couple?: boolean;
  /** 마을 3D 화면에서 내 집 사진을 찍는 함수 (12.4 A안). 비어 있으면 집 그림(SVG)으로 대신합니다 */
  captureRef?: MutableRefObject<StoryCaptureFn | null>;
  /** 화면 아래 짧은 안내 띄우기 */
  onToast: (message: string) => void;
  /**
   * 개발용 홍보 촬영 모드(?shoot=, 연습용 마을에서만)인지. true면 서비스 화면처럼 보이게:
   * 연습용 안내 문구를 숨기고, 링크를 운영 주소로 보여 주고, 「스토리」를 누르면 휴대폰에서 공유를 마치고 돌아왔을 때의 안내를 띄웁니다.
   * 만든 스토리 이미지는 촬영 프로그램이 원본 그대로 저장하도록 window.__shootExtra에 넣어 둡니다
   */
  shoot?: boolean;
}

/** 촬영 모드에서 링크 칸에 보여 줄 운영 주소 */
const SHOOT_ORIGIN = "https://www.howsyourchristmas.com";

declare global {
  interface Window {
    /** 촬영 모드: 촬영 프로그램이 영상과 함께 따로 저장할 파일 (label = 파일 이름, 확장자 제외) */
    __shootExtra?: { label: string; blob: Blob };
  }
}

/** 연습용 마을의 가짜 코드 (주소 모양만 보여 주기 위한 값) */
const DEMO_CODE = "demo00000000";

type Ready = { code: string; file: File; previewUrl: string };

/** 색 설명 이름 (마을 / 연인 / 마을 밖) */
const LEGEND_TEXT: Record<Locale, { village: string; partner: string; outside: string }> = {
  ja: { village: "村から", partner: "恋人から", outside: "村の外から" },
  ko: { village: "마을 편지", partner: "연인 편지", outside: "마을 밖" },
  en: { village: "Village", partner: "Partner", outside: "Outside" },
  zh: { village: "小镇", partner: "另一半", outside: "小镇以外" },
  "zh-TW": { village: "小鎮", partner: "另一半", outside: "小鎮以外" },
};

/** 카카오톡 버튼 이름 (5칸 줄에 들어가게 짧게) */
const KAKAO_LABEL: Record<Locale, string> = { ja: "カカオ", ko: "카카오톡", en: "Kakao", zh: "Kakao", "zh-TW": "Kakao" };
/** 카카오톡 공식 노랑 (초대 창의 카카오 버튼과 같은 색) */
const KAKAO_STYLE: CSSProperties = { backgroundColor: "#FEE500", color: "#191600" };

/** 막대 아래 단계마다 필요한 통수 */
const UNIT_TEXT: Record<Locale, string> = { ja: "{n}通", ko: "{n}통", en: "{n}", zh: "{n}封", "zh-TW": "{n}封" };

/** 스토리 공유를 마치고 돌아왔을 때 띄우는 알림 (링크는 이미 복사돼 있음) */
const PASTE_HINT: Record<Locale, string> = {
  ja: "ストーリーの「リンク」スタンプに貼り付けてください",
  ko: "스토리 화면에서 스티커 → 링크에 붙여 넣어 주세요",
  en: "Paste it into the Link sticker on your Story",
  zh: "请粘贴到快拍的「链接」贴纸里",
  "zh-TW": "請貼到限時動態的「連結」貼圖裡",
};

/** 집 카드의 "Lv.0 ・ ふつうの家" 사이 점 (일본어는 가운뎃점 ・) */
const LEVEL_SEPARATOR: Record<Locale, string> = { ja: " ・ ", ko: " · ", en: " · ", zh: " · ", "zh-TW": " · " };

/** LINE 공식 초록 (초대 창의 LINE 버튼과 같은 색) */
const LINE_GREEN = "#06C755";
/** 인스타그램 로고처럼 주황→분홍→보라 */
const INSTAGRAM_BG = "linear-gradient(45deg, #F58529, #DD2A7B 55%, #8134AF)";
/** 마을 밖 편지 색 (막대·색 설명) */
export const OUTSIDE_BAR = "linear-gradient(90deg, #e1306c, #f77737)";
/** 잠긴 단계 동그라미 / 그 안의 상자 색 */
const LOCKED_BG = "#e9ebf1";
const LOCKED_FG = "#a3a9bb";
/** 마지막 Lv.5 금색 */
const GOAL_GOLD = "#e8aa28";

/** 막대 끝 = 마지막 단계 통수 (10통) */
const LAST_THRESHOLD = GUEST_LEVEL_THRESHOLDS[GUEST_LEVEL_THRESHOLDS.length - 1];

/**
 * 받은 통수 → 막대 위 자리(0~100). 단계 사이를 같은 간격으로 나누고, 단계 안에서는 고르게 채웁니다.
 * 예) 0통 0, 3통 20, 4통 30, 5통 40, 9통 80, 10통 100
 */
export function barSpot(count: number): number {
  const stops = [0, ...GUEST_LEVEL_THRESHOLDS];
  const step = 100 / GUEST_LEVEL_THRESHOLDS.length;
  const n = Math.min(Math.max(count, 0), LAST_THRESHOLD);
  for (let i = 1; i < stops.length; i++) {
    if (n <= stops[i]) return (i - 1 + (n - stops[i - 1]) / (stops[i] - stops[i - 1])) * step;
  }
  return 100;
}

interface LevelTrackProps {
  total: number;
  villagePart: number;
  shortNames: readonly string[];
  unit: string;
  /** 다음 단계 위 말풍선 글 ({n} 자리에 남은 통수) */
  leftText: string;
}

/**
 * 레벨 진행률 막대: 선물 상자 Lv.1~4 + 금색 별 Lv.5, 아래에 Lv·짧은 이름·통수
 * 💡 동그라미 상태 4가지: 받음(남색) · 다음 단계(흰 바탕+빨간 테두리, 흔들림) · 잠김(회색) · 마지막(금색 별)
 */
function LevelTrack({ total, villagePart, shortNames, unit, leftText }: LevelTrackProps) {
  const nextIdx = GUEST_LEVEL_THRESHOLDS.findIndex((need) => total < need);
  const left = lettersToNextLevel(total);
  return (
    // 양옆 여백: 맨 끝 Lv.5 글자(가운데 정렬)가 카드 밖으로 넘치지 않게
    <div aria-hidden="true" className="relative mx-5 h-[108px]">
      {/* 막대: 먼저 분홍(합계까지), 그 위에 남색(마을 편지까지)을 겹쳐 칠해 두 색이 이어져 보이게 */}
      <div className="absolute inset-x-0 top-[41px] h-1.5 overflow-hidden rounded-full bg-[#dfe2ec]">
        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${barSpot(total)}%`, background: OUTSIDE_BAR }} />
        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${barSpot(villagePart)}%`, backgroundColor: UI_COLORS.navy }} />
      </div>
      {GUEST_LEVEL_THRESHOLDS.map((need, i) => {
        const last = i === GUEST_LEVEL_THRESHOLDS.length - 1;
        const reached = total >= need;
        const isNext = i === nextIdx;
        let circle: CSSProperties;
        let iconColor: string;
        if (last) {
          circle = { backgroundColor: reached ? GOAL_GOLD : "#fff6dc", border: "2px solid #f0c24b", boxShadow: "0 0 10px rgba(240,194,75,0.55)" };
          iconColor = reached ? "#ffffff" : GOAL_GOLD;
        } else if (reached) {
          circle = { backgroundColor: UI_COLORS.navy };
          iconColor = "#ffffff";
        } else if (isNext) {
          circle = { backgroundColor: "#ffffff", border: `2px solid ${UI_COLORS.accent}`, boxShadow: "0 0 0 5px rgba(200,50,74,0.14)" };
          iconColor = UI_COLORS.accent;
        } else {
          circle = { backgroundColor: LOCKED_BG };
          iconColor = LOCKED_FG;
        }
        const labelColor = last ? GOAL_GOLD : isNext || reached ? UI_COLORS.navy : UI_COLORS.muted;
        return (
          <div key={need} className="absolute top-0 flex w-16 -translate-x-1/2 flex-col items-center" style={{ left: `${(i + 1) * (100 / GUEST_LEVEL_THRESHOLDS.length)}%` }}>
            {/* 말풍선 자리 (다음 단계에만) */}
            <div className="flex h-[22px] items-end">
              {isNext && left !== null && (
                <span className="whitespace-nowrap rounded-lg px-2 py-[3px] text-[11px] font-bold text-white" style={{ backgroundColor: UI_COLORS.accent }}>
                  {leftText.replace("{n}", String(left))}
                </span>
              )}
            </div>
            <span
              className={"mt-1.5 flex size-8 items-center justify-center rounded-full" + (isNext && !last ? " animate-[gift-wiggle_1.8s_ease-in-out_infinite] motion-reduce:animate-none" : "")}
              style={circle}
            >
              {last ? (
                <Star className="size-[17px]" strokeWidth={0} style={{ fill: iconColor }} />
              ) : (
                <Gift className="size-4" strokeWidth={2.2} style={{ color: iconColor }} />
              )}
            </span>
            <span className="mt-1 text-[11px] font-bold leading-tight" style={{ color: labelColor }}>
              Lv.{i + 1}
            </span>
            <span className="whitespace-nowrap text-[10px] font-bold leading-tight" style={{ color: labelColor }}>
              {shortNames[i]}
            </span>
            <span className="text-[10px] leading-tight tabular-nums" style={{ color: UI_COLORS.muted }}>
              {unit.replace("{n}", String(need))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** 공유 아이콘 줄의 버튼 하나 (동그란 아이콘 + 아래 이름). href가 있으면 링크(<a>)로 만듭니다 */
function ShareIcon({ label, circle, disabled, href, onClick, children }: { label: string; circle: CSSProperties; disabled: boolean; href?: string; onClick: () => void; children: ReactNode }) {
  const inner = (
    <>
      <span className="flex size-[52px] items-center justify-center rounded-full" style={circle}>
        {children}
      </span>
      <span className="whitespace-nowrap text-[11px] font-bold tracking-tight">{label}</span>
    </>
  );
  const cls = "flex flex-col items-center gap-2 rounded-2xl py-1 transition-opacity active:opacity-70 disabled:opacity-40 aria-disabled:opacity-40";
  // 💡 LINE은 주소를 여는 것뿐이라 <a> 링크 (새 창으로 열어, 지금 화면은 그대로 둡니다). 준비 전에는 누를 수 없는 버튼
  if (href && !disabled) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} className={cls}>
        {inner}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls}>
      {inner}
    </button>
  );
}

export function StoryShareSheet({ open, onClose, villageId, isDemo, level, count, couple = false, captureRef, onToast, shoot = false }: StoryShareSheetProps) {
  const t = useMessages();
  const locale = useContext(LocaleContext);
  const houseRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [failed, setFailed] = useState(false);
  // 다시 시도를 누를 때마다 바뀌는 번호 (이 값이 바뀌면 아래 준비 과정을 다시 합니다)
  const [attempt, setAttempt] = useState(0);
  // 마을 밖(스토리 링크)으로 받은 편지 수. null = 아직 모름 (불러오는 동안은 색 설명을 숨김)
  const [storyCount, setStoryCount] = useState<number | null>(null);
  // 창이 열릴 때마다 다시 셉니다 (연습용 마을은 진짜 편지가 없어서, 모습을 보여 주려고 합계의 절반을 마을 밖 편지로 칩니다)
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
        if (shoot) window.__shootExtra = { label: "S2_story_image", blob: file };
        setReady({ code, file, previewUrl });
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      // 공유 이미지가 쓰던 메모리를 돌려줍니다
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setReady(null);
    };
  }, [open, isDemo, villageId, level, captureRef, attempt, shoot, t.storyImageHeadline, t.storyImageSub, t.storyImageSticker, t.appName]);

  const link = ready ? storyUrl(shoot ? SHOOT_ORIGIN : window.location.origin, ready.code, locale) : "";
  // LINE에는 링크만 보냅니다. 받는 쪽 대화방에 링크 미리보기 카드(제목·설명·그림)가 떠서 따로 글을 붙이지 않음 (12.5 사용자 결정)
  const lineUrl = ready ? lineShareUrl("", link) : "";

  // kind: 어느 버튼인지 (line = LINE으로 보내기, share = 스토리 공유를 마침, copy = 링크 복사) → 관리용 표 story_share_log에서 따로 셉니다
  function record(kind: StoryShareKind) {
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
      onToast(t.storyLinkCopied);
    } catch {
      onToast(t.inviteCopyFailed);
    }
  }

  // 스토리: 링크 복사 + 이미지 공유 창
  async function shareStory() {
    if (!ready) return;
    // 촬영 모드: 컴퓨터 브라우저에는 공유 창이 없어서, 휴대폰에서 공유를 마치고 돌아왔을 때 보이는 안내만 띄웁니다
    if (shoot) {
      onToast(PASTE_HINT[locale]);
      return;
    }
    // ⚠️ 공유 창은 "버튼을 누른 그 순간"에만 열 수 있어서, 복사를 기다리지 않고 복사·공유를 동시에 시작합니다
    // copying: 복사에 성공하면 true
    const copying =
      navigator.clipboard?.writeText(link).then(
        () => true,
        () => false,
      ) ?? Promise.resolve(false);
    const data = { files: [ready.file] };
    if (typeof navigator.share === "function" && navigator.canShare?.(data)) {
      try {
        await navigator.share(data);
        // 공유를 "마쳤을 때"만 셉니다 (창을 그냥 닫은 사람은 빼기)
        record("share");
        // 돌아왔을 때 링크도 복사돼 있으면: "링크 스티커에 붙여 넣기" 알림
        if (await copying) onToast(PASTE_HINT[locale]);
      } catch {
        // 사용자가 공유 창을 닫은 경우 등: 따로 알릴 필요 없음
      }
      return;
    }
    // 바로 공유할 수 없는 브라우저: 이미지를 저장하고 안내합니다
    record("share");
    await copying;
    saveImage();
    onToast(t.storyShareUnsupported);
  }

  // 카카오톡: 카카오 스크립트(SDK)로 링크를 카톡 대화방에 보냅니다 (초대 창 InviteSharePanel과 같은 방법)
  // 💡 sendScrap: 링크만 주면 카카오가 그 페이지의 미리보기(제목·그림)를 읽어 카드로 만들어 줍니다
  // 💡 관리용 기록은 남기지 않습니다 (기록 종류가 line·share·copy 셋뿐. 세려면 DB에 kakao 종류를 더해야 함)
  function shareKakao() {
    if (!ready) return;
    // ⚠️ 휴대폰은 "누른 그 순간"에만 다른 앱을 열어 주므로 기다리지 않고 바로 부릅니다
    const sdk = readyKakaoSdk();
    if (sdk) {
      try {
        sdk.Share.sendScrap({ requestUrl: link });
        return;
      } catch {
        // 스크립트가 실패하면 아래 예비 방법으로
      }
    }
    // 예비 방법: 링크를 복사해 두고 카톡에 붙여 넣으라고 안내합니다
    navigator.clipboard?.writeText(link).then(
      () => onToast(t.inviteKakaoFallback),
      () => onToast(t.inviteCopyFailed),
    );
  }

  // 더 보기: 휴대폰 공유 창에 링크만 넘깁니다 (카톡·X·메시지 등 다른 앱으로). 공유 창이 없으면 링크 복사로 대신
  // 💡 관리용 기록은 남기지 않습니다 (기록 종류가 line·share·copy 셋뿐이라, 스토리 공유와 섞이지 않게)
  async function shareMore() {
    if (!ready) return;
    const data = { url: link };
    if (typeof navigator.share === "function" && navigator.canShare?.(data) !== false) {
      try {
        await navigator.share(data);
      } catch {
        // 공유 창을 닫은 경우 등
      }
      return;
    }
    await copyLink();
  }

  const legend = LEGEND_TEXT[locale];
  const shownCount = Math.max(0, Math.floor(count));
  // 합계 = 마을(연인) 편지 + 마을 밖 편지. 집 단계는 합계로 정해지고, 막대 안에서 색으로만 나눠 보여 줍니다 (12.4 사용자 선택)
  // ⚠️ 마을 밖 편지는 "이 마을의 스토리 링크"로 받은 것만 셉니다. 여러 마을에 사는 사람이 다른 마을 링크로 받은 편지는 마을 편지 쪽에 들어갑니다 (드문 경우라 그대로 둠)
  const storyPart = Math.min(storyCount ?? 0, shownCount);
  const villagePart = shownCount - storyPart;
  const houseLevel = Math.min(Math.max(level, 0), t.guestLevelNames.length - 1);
  const disabled = !ready;
  // 카카오톡 버튼 (언어에 따라 줄의 앞·뒤 자리가 달라서 한 번 만들어 두고 끼워 넣습니다)
  const kakaoIcon = (
    <ShareIcon label={KAKAO_LABEL[locale]} circle={KAKAO_STYLE} disabled={disabled} onClick={shareKakao}>
      <MessageCircle className="size-7" fill="currentColor" aria-hidden="true" />
    </ShareIcon>
  );

  return (
    <Overlay open={open} onClose={onClose} title={t.storyShare}>
      <div className="flex flex-col" style={{ color: UI_COLORS.navy }}>
        {/* ① 집 카드: 내 집 그림 + 지금 단계 이름 + 받은 편지 수, 아래에 레벨 진행률 */}
        <div className="flex flex-col gap-2.5 rounded-[20px] p-3.5 pb-3" style={{ backgroundColor: UI_COLORS.surface }}>
          <div className="flex items-center gap-3">
            <div className="size-[52px] shrink-0 overflow-hidden rounded-xl bg-white">
              <HouseLevelPicture level={houseLevel} className="size-full" />
            </div>
            <p className="min-w-0 flex-1 text-[15px] font-bold leading-snug">
              Lv.{houseLevel}
              {LEVEL_SEPARATOR[locale]}
              {t.guestLevelNames[houseLevel]}
            </p>
            <p className="shrink-0 text-[22px] font-bold tabular-nums">
              {shownCount}
              <span className="text-[13px] font-medium" style={{ color: UI_COLORS.muted }}>
                /{LAST_THRESHOLD}
              </span>
            </p>
          </div>
          <LevelTrack total={shownCount} villagePart={villagePart} shortNames={t.guestLevelShortNames} unit={UNIT_TEXT[locale]} leftText={t.storyLettersLeft} />
          {/* 색 설명: ● 마을 편지 1 · ● 마을 밖 1 */}
          {storyCount !== null && (
            <p className="flex items-center justify-center gap-3 text-xs tabular-nums" style={{ color: UI_COLORS.muted }}>
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: UI_COLORS.navy }} />
                {couple ? legend.partner : legend.village} {villagePart}
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full" style={{ background: OUTSIDE_BAR }} />
                {legend.outside} {storyPart}
              </span>
            </p>
          )}
        </div>

        {/* ② 한 줄 설명 */}
        <p className="mt-5 px-1 text-[15px] font-bold leading-snug">{t.storyShareDesc}</p>

        {/* 3D 사진을 못 찍었을 때 대신 넣을 집 그림 (화면에는 안 보임). 꾸민 모습은 스포라서 항상 0단계 (12.4) */}
        <div ref={houseRef} className="hidden" aria-hidden="true">
          <HouseLevelPicture level={0} />
        </div>

        {/* ③ 공유 아이콘 줄: (카카오톡·LINE 순서는 언어별) · 스토리 · 이미지 저장 · 더 보기
            한국어는 카카오톡을 맨 앞에, 일본어·영어는 LINE을 맨 앞에 둡니다 (초대 창과 같은 규칙) */}
        <KakaoSdkScript />
        <div className="mt-4 grid grid-cols-5">
          {locale === "ko" && kakaoIcon}
          <ShareIcon label="LINE" circle={{ backgroundColor: LINE_GREEN, color: "#ffffff" }} disabled={disabled} href={lineUrl} onClick={() => record("line")}>
            <MessageCircle className="size-7" aria-hidden="true" />
          </ShareIcon>
          {locale !== "ko" && kakaoIcon}
          <ShareIcon label={t.storyIconStory} circle={{ background: INSTAGRAM_BG, color: "#ffffff" }} disabled={disabled} onClick={shareStory}>
            <InstagramIcon className="size-[26px]" aria-hidden="true" />
          </ShareIcon>
          <ShareIcon label={t.storySaveImage} circle={{ backgroundColor: UI_COLORS.surface }} disabled={disabled} onClick={saveImage}>
            <Download className="size-6" aria-hidden="true" />
          </ShareIcon>
          <ShareIcon label={t.storyIconMore} circle={{ backgroundColor: UI_COLORS.surface }} disabled={disabled} onClick={shareMore}>
            <Ellipsis className="size-6" aria-hidden="true" />
          </ShareIcon>
        </div>

        {/* ④ 스티커 안내 (분홍 알약) */}
        <p className="mt-4 flex items-center gap-1.5 self-center rounded-full px-3 py-[7px] text-xs font-bold" style={{ backgroundColor: "#fdf1f3", color: "#a3233a" }}>
          <Link2 className="size-3.5 shrink-0" aria-hidden="true" />
          {t.storyStickerHint}
        </p>

        {/* ⑤ 링크 칸 + 복사. 준비 중이면 빙글 아이콘, 실패하면 다시 시도 */}
        <div className="mt-4 flex h-[52px] items-center gap-2 rounded-[14px] pl-3.5 pr-1.5" style={{ backgroundColor: UI_COLORS.surface }}>
          <div className="min-w-0 flex-1 truncate text-[13px]" style={{ color: UI_COLORS.muted }}>
            {ready ? (
              link.replace(/^https?:\/\//, "")
            ) : failed ? (
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="underline">
                <Sentences text={t.storyLoadFailed} />
              </button>
            ) : (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
          </div>
          <button
            type="button"
            onClick={copyLink}
            disabled={disabled}
            className="h-10 shrink-0 rounded-[10px] px-3.5 text-[13px] font-bold text-white transition-opacity active:opacity-80 disabled:opacity-40"
            style={{ backgroundColor: UI_COLORS.navy }}
          >
            {t.storyCopy}
          </button>
        </div>

        {isDemo && !shoot && (
          <p className="mt-3 text-center text-xs" style={{ color: UI_COLORS.muted }}>
            {t.storyDemo}
          </p>
        )}
      </div>
    </Overlay>
  );
}
