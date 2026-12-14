"use client";

// 메뉴 창: 마을 화면의 기능을 한곳에 모아 둔 창입니다.
//   0) 맨 위 (12.5): 업데이트 소식 배너 (NewsBanner). 누르면 お知らせ 창(NewsSheet). 소식이 없으면 숨김
// 11.26 사용자 요청: 화면 위에 흩어져 있던 버튼(편지함·꾸미기·초대)을 여기로 옮겼습니다.
//   1) 맨 위: 자주 쓰는 기능 3개 (아이콘 타일). 트리 전체 보기는 화면 왼쪽 아래 버튼으로 따로 있습니다
//   1-2) 마을 목록: 내가 들어간 다른 마을로 이동 (F017, Task 017)
//   2) 가운데: 설정 (하늘 아침/밤, 언어, 마을 이름·닉네임 바꾸기, 정원(12.4: 친구 마을, "3 / 10명"))
//   2-1) 약관·문의하기 (12.4): 다른 주소의 페이지로 넘어가고, 그 페이지의 뒤로 가기로 마을에 돌아옵니다
//   3) 아래: 로그아웃, "앱 출시 coming soon" 안내, 공식 인스타그램 아이콘 (12.3: 로그인 화면처럼 작은 아이콘)
// 겹쳐 뜨는 창 뼈대는 components/overlay/Overlay.tsx를 그대로 씁니다.

import { ChevronRight, CircleHelp, House, CircleUserRound, FileText, Languages, Link2, LogOut, Mail, MapPinned, MessageCircle, Moon, PenLine, Shirt, Sun, SunMoon, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import Overlay from "@/components/overlay/Overlay";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { InstagramIcon } from "@/components/ui/InstagramIcon";
import { INSTAGRAM_URL } from "@/lib/links";
import { CONTACT_PATH, TERMS_PATH } from "@/lib/legal";
import { legalUi } from "@/i18n/legal";
import { htmlLang, LOCALE_NAMES, LOCALES, type Locale } from "@/i18n/messages";
import { SKY_MODES, UI_COLORS, type SkyMode } from "@/lib/village/theme";
import type { NewsCategory, NewsItem } from "@/lib/news/updates";
import { NewsBanner } from "./NewsBanner";

interface MenuSheetProps {
  open: boolean;
  labels: {
    title: string;
    letterbox: string;
    customize: string;
    nickname: string;
    /** 마을 이름 바꾸기 줄의 이름 (Task 032) */
    villageName: string;
    /** 정원 줄의 이름과 오른쪽 값 (12.4, 예: "정원" · "3 / 10명") */
    capacity?: string;
    capacityValue?: string;
    invite: string;
    /** "스토리로 편지 받기" (마을 밖 편지, 안 B 12.3). 없으면 줄을 숨깁니다 */
    storyShare?: string;
    villages: string;
    skyMode: string;
    skyNames: Record<SkyMode, string>;
    language: string;
    howTo: string;
    logout: string;
    /** 계정 삭제 링크 (12.5) */
    deleteAccount: string;
    comingSoon: string;
    /** 인스타그램 아이콘의 이름 (화면 읽기 도구용) */
    instagram: string;
    /** 업데이트 소식 카드의 글자 (12.5) */
    news: { title: string; seeAll: string; isNew: string; categories: Record<NewsCategory, string> };
  };
  /** 업데이트 소식 (최신이 맨 위). 비어 있으면 카드를 숨깁니다 (12.5) */
  news: NewsItem[];
  /** 메뉴를 열기 직전에 마지막으로 본 소식 id (NEW 표시용) */
  newsSeenId: string | null;
  /** お知らせ 창 열기. id를 주면 그 소식의 상세로 바로 (12.5) */
  onOpenNews: (id?: string) => void;
  onOpenLetterbox: () => void;
  onOpenCustomize: () => void;
  onOpenInvite: () => void;
  /** "스토리로 편지 받기" 창 열기 (내 편지 링크 + 인스타 스토리 이미지). 없으면 줄을 숨깁니다 */
  onOpenStoryShare?: () => void;
  /** 마을 목록 창 열기 (내가 들어간 다른 마을로 이동) */
  onOpenVillages: () => void;
  /** "이용 방법" 안내 창 열기 */
  onOpenHowTo: () => void;
  /** 닉네임 바꾸기 창 열기. 없으면 줄을 숨깁니다 (연습용 마을) */
  onOpenNickname?: () => void;
  /** 마을 이름 바꾸기 창 열기 (주민이면 누구나, Task 032). 없으면 줄을 숨깁니다 (연습용 마을) */
  onOpenVillageName?: () => void;
  /** 정원 조절 창 열기 (12.4). 친구 마을이면 넘깁니다 (만든 사람이 아니면 창에서 숫자만 봄). 없으면 줄을 숨깁니다 */
  onOpenCapacity?: () => void;
  /** 지금 하늘 (아침 / 밤) */
  sky: SkyMode;
  onSkyChange: (sky: SkyMode) => void;
  /** 지금 화면 언어 */
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onClose: () => void;
  onLogout: () => void;
  /** 계정 삭제 확인 창 열기 (12.5). 없으면 링크를 숨깁니다 (연습용 마을) */
  onDeleteAccount?: () => void;
}

/** 하늘 버튼 아이콘: 아침 해 / 달 */
const SKY_ICONS = { day: Sun, night: Moon } as const;

/** 기능 타일 하나: 둥근 네모 안의 아이콘 + 아래 이름 */
function ActionTile({ icon: Icon, label, tint, onClick }: { icon: LucideIcon; label: string; tint: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group flex min-w-0 flex-col items-center gap-2 py-1">
      <span
        className="flex size-14 items-center justify-center rounded-[20px] transition group-active:scale-90"
        style={{ backgroundColor: `${tint}1a`, color: tint }}
      >
        <Icon className="size-6" strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span className="w-full truncate text-center text-xs font-semibold">{label}</span>
    </button>
  );
}

export function MenuSheet({
  open,
  labels,
  news,
  newsSeenId,
  onOpenNews,
  onOpenLetterbox,
  onOpenCustomize,
  onOpenInvite,
  onOpenStoryShare,
  onOpenVillages,
  onOpenHowTo,
  onOpenNickname,
  onOpenVillageName,
  onOpenCapacity,
  sky,
  onSkyChange,
  locale,
  onLocaleChange,
  onClose,
  onLogout,
  onDeleteAccount,
}: MenuSheetProps) {
  const legal = legalUi(locale);
  return (
    // size="tall": お知らせ 창과 같은 높이로 고정 (메뉴 → 소식 → 메뉴로 오가도 창 높이가 그대로)
    <Overlay open={open} onClose={onClose} title={labels.title} size="tall">
      <div className="flex flex-col gap-4">
        {/* 0) 업데이트 소식 (12.5) */}
        <NewsBanner items={news} seenId={newsSeenId} locale={locale} labels={labels.news} onOpen={onOpenNews} />
        {/* 소식과 아래 메뉴 사이 구분선 (소식이 없으면 배너가 안 그려지므로 선도 없음) */}
        {news.length > 0 && <hr aria-hidden="true" className="border-t border-[#eceef3]" />}

        {/* 1) 자주 쓰는 기능 */}
        <div className="grid grid-cols-3 gap-1">
          <ActionTile icon={Mail} label={labels.letterbox} tint={UI_COLORS.accent} onClick={onOpenLetterbox} />
          <ActionTile icon={Shirt} label={labels.customize} tint="#3b6fd4" onClick={onOpenCustomize} />
          <ActionTile icon={Link2} label={labels.invite} tint="#c07a12" onClick={onOpenInvite} />
        </div>

        {/* 1-1) 내 집 업그레이드: 초대(마을 주민 모으기)와 헷갈리지 않게 넓은 줄로 따로 둡니다 */}
        {onOpenStoryShare && labels.storyShare && (
          <button
            type="button"
            onClick={onOpenStoryShare}
            className="flex min-h-14 items-center gap-3 rounded-2xl px-4 text-left text-white transition active:brightness-95"
            style={{ background: `linear-gradient(90deg, ${UI_COLORS.nightSky}, #3b4680)` }}
          >
            {/* 12.5: 인스타 전용이 아니게 돼서(LINE이 주 경로) 인스타 색 대신 밤하늘 남색 + 금빛 집 아이콘 (창 안 Lv.5 금색 별과 이어지게) */}
            <House className="size-5 shrink-0" style={{ color: "#f6d27a" }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{labels.storyShare}</span>
            <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
          </button>
        )}

        {/* 1-2) 마을 목록: 줄 전체가 버튼입니다 */}
        <button
          type="button"
          onClick={onOpenVillages}
          className="flex min-h-14 items-center gap-3 rounded-2xl px-4 text-left transition active:brightness-95"
          style={{ backgroundColor: UI_COLORS.surface }}
        >
          <MapPinned className="size-5 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{labels.villages}</span>
          <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
        </button>

        {/* 2) 설정: 한 카드 안에 줄로 나눠 담습니다 */}
        <div className="flex flex-col rounded-2xl" style={{ backgroundColor: UI_COLORS.surface }}>
          <div className="flex min-h-14 items-center gap-3 px-4">
            <SunMoon className="size-5 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{labels.skyMode}</span>
            <SegmentedControl
              compact
              ariaLabel={labels.skyMode}
              value={sky}
              onChange={onSkyChange}
              options={SKY_MODES.map((mode) => {
                const Icon = SKY_ICONS[mode];
                return { value: mode, label: labels.skyNames[mode], icon: <Icon className="size-3.5" aria-hidden="true" /> };
              })}
            />
          </div>
          <span className="mx-4 h-px bg-[#e2e4ec]" aria-hidden="true" />
          {/* 언어는 네 개(12.4 영어, 12.14 중국어 추가)라 이름 옆에 놓으면 "Lang…"처럼 잘려서, 이름 아래 줄에 꽉 채워 놓습니다 */}
          <div className="flex flex-col gap-2.5 px-4 py-3">
            <div className="flex items-center gap-3">
              <Languages className="size-5 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{labels.language}</span>
            </div>
            <SegmentedControl
              compact
              fill
              ariaLabel={labels.language}
              value={locale}
              onChange={onLocaleChange}
              // 각 언어 이름은 그 언어의 글꼴로 보이게 lang을 붙입니다
              options={LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l], lang: htmlLang(l) }))}
            />
          </div>
          {onOpenVillageName && (
            <>
              <span className="mx-4 h-px bg-[#e2e4ec]" aria-hidden="true" />
              {/* 마을 이름 바꾸기 (Task 032): 줄 전체가 버튼입니다 */}
              <button
                type="button"
                onClick={onOpenVillageName}
                className="flex min-h-14 items-center gap-3 px-4 text-left transition active:bg-black/5"
              >
                <PenLine className="size-5 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{labels.villageName}</span>
                <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
              </button>
            </>
          )}
          {onOpenCapacity && labels.capacity && (
            <>
              <span className="mx-4 h-px bg-[#e2e4ec]" aria-hidden="true" />
              {/* 정원 (12.4): 오른쪽에 "모인 사람 / 정원"을 보여 주고, 누르면 정원 조절 창이 열립니다 */}
              <button
                type="button"
                onClick={onOpenCapacity}
                className="flex min-h-14 items-center gap-3 px-4 text-left transition active:bg-black/5"
              >
                <Users className="size-5 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{labels.capacity}</span>
                <span className="shrink-0 text-sm font-semibold tabular-nums" style={{ color: UI_COLORS.muted }}>
                  {labels.capacityValue}
                </span>
                <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
              </button>
            </>
          )}
          {onOpenNickname && (
            <>
              <span className="mx-4 h-px bg-[#e2e4ec]" aria-hidden="true" />
              {/* 이 마을에서 쓰는 닉네임 바꾸기: 줄 전체가 버튼입니다 */}
              <button
                type="button"
                onClick={onOpenNickname}
                className="flex min-h-14 items-center gap-3 px-4 text-left transition active:bg-black/5"
              >
                <CircleUserRound className="size-5 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{labels.nickname}</span>
                <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
              </button>
            </>
          )}
          <span className="mx-4 h-px bg-[#e2e4ec]" aria-hidden="true" />
          {/* 이용 방법 다시 보기: 줄 전체가 버튼입니다 */}
          <button
            type="button"
            onClick={onOpenHowTo}
            className="flex min-h-14 items-center gap-3 rounded-b-2xl px-4 text-left transition active:bg-black/5"
          >
            <CircleHelp className="size-5 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{labels.howTo}</span>
            <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
          </button>
        </div>

        {/* 2-1) 약관·문의하기 (12.4): 페이지 이동이라 버튼 대신 링크(Link)입니다. 문구는 i18n/legal.ts */}
        <div className="flex flex-col rounded-2xl" style={{ backgroundColor: UI_COLORS.surface }}>
          <Link href={TERMS_PATH} className="flex min-h-14 items-center gap-3 rounded-t-2xl px-4 transition active:bg-black/5">
            <FileText className="size-5 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{legal.menuTerms}</span>
            <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
          </Link>
          <span className="mx-4 h-px bg-[#e2e4ec]" aria-hidden="true" />
          <Link href={CONTACT_PATH} className="flex min-h-14 items-center gap-3 rounded-b-2xl px-4 transition active:bg-black/5">
            <MessageCircle className="size-5 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{legal.contact}</span>
            <ChevronRight className="size-4 shrink-0" style={{ color: UI_COLORS.muted }} aria-hidden="true" />
          </Link>
        </div>

        {/* 3) 로그아웃 + 안내 */}
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:bg-black/5"
            style={{ color: UI_COLORS.muted }}
          >
            <LogOut className="size-4" aria-hidden="true" />
            {labels.logout}
          </button>
          {/* 계정 삭제 (12.5): 실수로 누르지 않게 로그아웃 아래에 작고 흐린 글자로만 둡니다 */}
          {onDeleteAccount && (
            <button
              type="button"
              onClick={onDeleteAccount}
              className="min-h-11 rounded-xl px-4 text-xs underline underline-offset-2 transition active:bg-black/5"
              style={{ color: UI_COLORS.muted }}
            >
              {labels.deleteAccount}
            </button>
          )}
          <p className="text-center text-xs" style={{ color: UI_COLORS.muted }}>
            {labels.comingSoon}
          </p>
          {/* 공식 인스타그램: 로그인 화면과 같은 작고 흐린 아이콘 (줄 대신 아이콘 하나, 12.3 사용자 요청)
              target="_blank": 새 탭에서 열어 마을 화면이 그대로 남게 합니다 (휴대폰에 인스타 앱이 있으면 보통 앱이 열립니다)
              rel="noopener noreferrer": 새로 열린 페이지가 우리 페이지를 건드리지 못하게 막는 안전장치
              size-11(44px): 아이콘은 작아도 손가락으로 누르기 편한 최소 크기는 지킵니다
              aria-label: 글자 없는 아이콘이라, 화면 읽기 도구가 "공식 인스타그램"이라고 읽게 합니다 */}
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={labels.instagram}
            className="flex size-11 items-center justify-center rounded-full opacity-70 transition hover:opacity-100 active:scale-90"
            style={{ color: UI_COLORS.muted }}
          >
            <InstagramIcon className="size-[18px]" aria-hidden="true" />
          </a>
        </div>
      </div>
    </Overlay>
  );
}
