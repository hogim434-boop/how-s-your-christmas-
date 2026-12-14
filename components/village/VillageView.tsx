"use client";

// 마을 화면 한 장입니다. 3D 장면(VillageScene)과, 그 위에 겹치는 화면(HUD·겹침 창)을 모두 가집니다.
// 지금은 가짜 데이터로 그리고, 진짜 데이터로 바뀌어도 이 파일의 모양은 같게 유지합니다.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useProgress } from "@react-three/drei";
import { useRouter } from "next/navigation";
import VillageScene from "./VillageScene";
import { createWalkStore } from "@/lib/village/walkStore";
import { createRemoteStore } from "@/lib/village/remoteStore";
import { MY_EMOTE_ID, createEmoteStore } from "@/lib/village/emoteStore";
import { createGreetStore } from "@/lib/village/greetStore";
import { HIGHFIVE_NEAR } from "@/lib/village/greet";
import type { EmoteKind } from "@/lib/village/emotes";
import { createOnlineStore } from "@/lib/village/onlineStore";
import { buildObstacles } from "@/lib/village/collision";
import { PROGRESS_POLL_LIVE_MS, PROGRESS_POLL_MS, spawnPoint } from "@/lib/village/liveProtocol";
import { useLiveWalk } from "@/lib/village/useLiveWalk";
import { ghostId, ghostNames, startGhosts } from "@/lib/dummy/ghosts";

/** 사진 촬영 전용 친구 캐릭터의 id (window.__photoBuddy) */
const PHOTO_BUDDY_ID = "photo-buddy";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import type { Notice } from "@/lib/auth/next";
import { NameTagLayer, RemoteNameTagLayer, type NameTagData } from "./NameTag";
import { EmoteEffectLayer } from "./EmoteEffects";
import { EmoteWheel } from "./hud/EmoteWheel";
import { GreetCard } from "./hud/GreetCard";
import { HighfiveBanner, type HighfiveBannerMessage } from "./hud/HighfiveBanner";
import { createCharacterScreen } from "@/lib/village/emoteWheel";
import { MailboxPromptLayer } from "./MailboxPrompt";
import { PlayerBubbleLayer } from "./PlayerBubble";
import { approachPoint, type Spot } from "@/lib/village/proximity";
import { LoadingCover } from "./hud/LoadingCover";
import { TopBar } from "./hud/TopBar";
import { BottomBar } from "./hud/BottomBar";
import { DevLevelBar } from "./hud/DevLevelBar";
import { LevelUpEffect } from "./hud/LevelUpEffect";
import { RevisitBanner } from "./hud/RevisitBanner";
import { GaugePanel } from "./hud/GaugePanel";
import { blinkStage } from "./reveal";
import { isReached } from "@/lib/decor/gauge";
import { FpsMeter } from "./hud/FpsMeter";
import { MenuSheet } from "./hud/MenuSheet";
import { NewsSheet } from "./hud/NewsSheet";
import { StoryShareSheet } from "@/components/guest/StoryShareSheet";
import { GuestLettersSection, markGuestLetterOpened, readOpenedGuestLetters } from "@/components/guest/GuestLettersSection";
import { fetchGuestHouseLevels, fetchMyHouseLetterCount, type GuestLetter } from "@/lib/guest/store";
import { MAX_GUEST_LEVEL, countForLevel, guestLevel, guestProgress, raisedGuestLevels, sameGuestLevels, type GuestLevels } from "@/lib/guest/levels";
import { GUEST_LOOK_LEVEL, UPPER_FLOOR_LIFT, isTwoStory } from "@/lib/guest/houseLooks";
import { VillageListPanel } from "@/components/villages/VillageListPanel";
import { dummyVillageRows } from "@/lib/dummy/villages";
import { toVillageList, type MyVillageRow } from "@/lib/villages/list";
import { fetchMyVillages } from "@/lib/villages/store";
import { HowToPlay } from "./HowToPlay";
import type { StoryCaptureFn } from "./StoryCapture";
import NicknameForm from "./NicknameForm";
import VillageNameForm from "./VillageNameForm";
import DeleteVillageForm from "./DeleteVillageForm";
import DeleteAccountForm from "@/components/account/DeleteAccountForm";
import { deleteAccountAction } from "@/app/account/actions";
import { Toast, type ToastMessage } from "./hud/Toast";
import Overlay from "@/components/overlay/Overlay";
import { LetterForm } from "@/components/letters/LetterForm";
import { LetterboxPanel, type AnswerRow, type CoupleLetterbox, type SentLetterRow } from "@/components/letters/LetterboxPanel";
import { LetterReader } from "@/components/letters/LetterReader";
import { QuestionSheet } from "@/components/couple/QuestionSheet";
import { CoupleAnswersView } from "@/components/couple/CoupleAnswersView";
import { SECONDARY_BUTTON } from "@/components/ui/styles";
import { answeredCount, parseChoice, partnerAnswerCount, questionOf, type AnswerMap } from "@/lib/couple/questions";
import { letterPreview } from "@/lib/letters/rules";
import { saveAnswer } from "@/lib/couple/store";
import { DressCarousel } from "@/components/character/DressCarousel";
import { X } from "lucide-react";
import { finalizeParts } from "@/lib/character/dressState";
import { houseSlots, ringRadius, walkRadius } from "@/lib/village/layout";
import { christmasPhase, daysUntilChristmas, msUntilNextPhase, parseDevDate } from "@/lib/village/dday";
import { inviteUrl } from "@/lib/village/invite";
import { InviteSharePanel } from "@/components/village/InviteSharePanel";
import { recordInviteStep, type InviteStep } from "@/lib/village/inviteLog";
import { hasCreatedVillage, markNewVillagePromptSeen, newVillagePromptSeen } from "@/lib/village/newVillagePrompt";
import { DEMO_PARTNER_ANSWERS, getDummyVillage, type DummyOptions } from "@/lib/dummy/village";
import type { VillageData } from "@/lib/village/data";
import { saveResidentNickname, saveResidentParts } from "@/lib/village/saveParts";
import { fetchVillageName, nameChangeNotice, renameVillage } from "@/lib/villages/rename";
import { capacityRange, setVillageCapacity } from "@/lib/villages/capacity";
import { CapacityEditor } from "@/components/village/CapacityEditor";
import { deleteVillage } from "@/lib/villages/remove";
import {
  initialSentLetters,
  loadSentLetters,
  receivedLetters,
  removeLetter,
  saveSentLetters,
  upsertLetter,
} from "@/lib/dummy/letters";
import { isLetterLocked } from "@/lib/letters/rules";
import { isUnread, markOpenedInList } from "@/lib/letters/reading";
import { deleteLetter, editLetter, fetchProgress, fetchSentLetters, markLetterOpened, sendLetter } from "@/lib/letters/store";
import { readSession, writeSession } from "@/lib/storage";
import { putSentLetter, type SentLetter } from "@/lib/letters/types";
import type { LetterError } from "@/lib/letters/errors";
import { computeDecorLevel, progressPercent, requiredCount } from "@/lib/decor/progress";
import { loadDraft, saveDraft, type LetterDraft } from "@/lib/letters/drafts";
import type { PaperKey } from "@/lib/letters/papers";
import { confirmPaperPurchase, hasPaperPack, redeemPromoCode, startPaperCheckout, type PromoResult } from "@/lib/letters/purchases";
import { DEFAULT_PAPER } from "@/lib/letters/papers";
import { DEFAULT_PARTS, loadCharacterParts, partsFromSeed, saveCharacterParts } from "@/lib/character/parts";
import { PET_KEYS, isPetKey } from "@/lib/character/pets";
import type { CharacterParts } from "@/types/domain";
import { MAX_DECOR_LEVEL } from "@/lib/decor/decorTable";
import { countText, getMessages, htmlLang, type Locale } from "@/i18n/messages";
import { LocaleContext } from "@/i18n/LocaleContext";
import { loadCapacityAsked, loadIntroSeen, loadLocale, loadNewsSeen, loadSeen, loadSky, saveCapacityAsked, saveIntroSeen, saveLocale, saveNewsSeen, saveSeen, saveSky } from "@/lib/village/preferences";
import { NEWS } from "@/lib/news/updates";
import { firstVisitSeenId, hasUnreadNews, latestNewsId, sortNews } from "@/lib/news/news";
import { nextSeen, revisitBanner, type RevisitBanner as RevisitBannerData } from "@/lib/village/revisit";
import { fetchDesigns, saveDesign } from "@/lib/decor/ornamentStore";
import { ORNAMENT_LEVELS, sameDesigns, treeOrnaments as buildTreeOrnaments, type OrnamentDesign } from "@/lib/decor/treeOrnaments";

import { OrnamentEditSheet } from "./hud/OrnamentEditSheet";
import { SKY_THEMES, UI_COLORS, type SkyMode } from "@/lib/village/theme";
// 개발용 홍보 영상 촬영 모드 (?shoot=, docs/marketing/intro-reel-prompt.md)
import { findClip, SHOOT_GHOST_NAMES, SHOOT_INVITE_CODE, SHOOT_INVITE_ORIGIN, SHOOT_NAMES, SHOOT_RESIDENTS } from "@/lib/trailer/clips";
import { shootState, shootTime } from "@/lib/trailer/shootState";
import { TrailerCamera } from "./trailer/TrailerCamera";
import { FlyingLetter } from "./trailer/FlyingLetter";
import { ShootDirector, type ShootActions } from "./trailer/ShootDirector";
import { LetterDrop } from "./trailer/LetterDrop";
import { LetterPost } from "./trailer/LetterPost";
import { postSlot } from "@/lib/trailer/letterPost";
import { PhotoProps } from "./trailer/PhotoProps";

/**
 * 꾸미기 중(12.10 E2) 위아래 버튼·이름표를 숨기는 방법: 화면에서 지우지 않고 투명하게(opacity 0)만 합니다.
 * 💡 지웠다가 다시 만들면 줌인·줌아웃이 시작되는 장면에 그 일이 몰려 살짝 걸렸습니다 (12.10 사용자 실기 확인)
 *    inert를 함께 걸어, 투명한 동안에는 누르기·키보드 이동이 닿지 않게 합니다
 */
const DRESS_HIDE = { opacity: 0 } as const;
/** 숨기고 보일 때 부드럽게 (투명도만 바꿔서 휴대폰 부담이 거의 없음) */
const DRESS_FADE = "transition-opacity duration-200";

/** 업데이트 소식 (12.5): 최신이 맨 위로 정렬한 목록과 가장 최근 소식 id. 배포마다 고정이라 한 번만 계산합니다 */
const NEWS_SORTED = sortNews(NEWS);
const LATEST_NEWS_ID = latestNewsId(NEWS);

interface VillageViewProps {
  /** 주소의 마을 번호 */
  id: string;
  /** 주소 뒤 ?n=&level=&dev=&tree=&customize=&unlock= 에서 읽은 값 */
  options: DummyOptions;
  /** 데이터베이스에서 읽은 진짜 마을. 없으면(연습용 마을 /village/demo) 가짜 마을을 만들어 씁니다 */
  village?: VillageData;
  /** 장식 단계(0~10). 주면 화면 안의 슬라이더 값 대신 이 값을 씁니다 */
  level?: number;
  /** true면 카메라가 트리 전체를 보여 줍니다. 주면 화면 안의 버튼 값 대신 이 값을 씁니다 */
  treeView?: boolean;
  /** 들어오자마자 띄울 안내 (주민이 아닌 마을에서 튕겨 왔을 때) */
  notice?: Notice;
  /** 함께 걷기를 켤지 (서버 환경 변수 LIVE_WALK=1). 연습용 마을에서는 켜지지 않습니다 */
  liveWalk?: boolean;
  /** 유료 편지지 판매를 켤지 (서버에 Stripe 설정이 있을 때만 true, 12.9). 꺼져 있으면 무료 5종만 보입니다 */
  paperSales?: boolean;
}

/** 마을에 처음 들어온 사람에게 이용 방법 안내를 띄우기까지 기다리는 시간(밀리초). 마을을 한번 둘러볼 틈을 줍니다 */
const INTRO_DELAY_MS = 1200;

/** "12.25가 지나서 화면을 새로 불러왔음" 표시를 적어 두는 이름 (이 탭에서 한 번만 새로 부르기 위해) */
const UNLOCK_RELOAD_KEY = "hyc.unlockReloaded";

/** 지금 열려 있는 겹침 창. 편지 쓰기는 누구에게 쓰는지(residentId)도 함께 기억 */
type OverlayState =
  | null
  | { kind: "write"; residentId: string }
  | { kind: "letterbox" }
  // 받은 편지 읽기. firstOpen = 처음 여는 편지인지(봉투 개봉 연출을 보여 줄지). 창을 여는 순간 한 번만 정합니다
  | { kind: "read"; letterId: string; firstOpen: boolean }
  // 꾸미기 (12.10 E2): draft = 고르는 중인 모습 (마을 속 내 캐릭터가 바로 이 옷을 입습니다). 창을 닫으면 함께 사라집니다
  // preview = Coming soon 펫에 멈춰 있을 때 장면에만 보여 주는 모습 (저장·전송 안 함, 12.11)
  | { kind: "customize"; draft?: CharacterParts; preview?: CharacterParts }
  | { kind: "nickname" }
  // 마을 이름 바꾸기 (Task 032): 주민이면 누구나
  | { kind: "villageName" }
  // 정원 조절 창 (12.4, 메뉴의 "마을 정원"). next: "invite"면 처음 초대할 때 거치는 길 → 다 하면 초대 창으로
  | { kind: "capacity"; next?: "invite" }
  // 마을 삭제 확인 (12.4): 마을 목록에서 고른 마을. 주민이면 누구나, "다른 주민들에게 허락을 받았나요?" 경고 뒤에 삭제
  | { kind: "deleteVillage"; id: string; name: string }
  // 계정 삭제 확인 (12.5): 메뉴 맨 아래 링크에서
  | { kind: "deleteAccount" }
  | { kind: "menu" }
  // お知らせ 창 (12.5). id가 있으면 그 소식의 상세부터
  | { kind: "news"; id?: string }
  // 진행률 게이지 (F008): 단계별 장식 목록. 달성한 줄을 누르면 마을에서 그 장식이 깜빡임
  | { kind: "gauge" }
  // 마을 목록 (F017): 내가 들어간 마을들을 보고 다른 마을로 이동
  | { kind: "villages" }
  /** 스토리로 편지 받기 (마을 밖 편지, 안 B 12.3) */
  | { kind: "storyShare" }
  /** 초대 창: 초대 링크를 카카오톡·LINE으로 보내거나 복사 (12.4) */
  | { kind: "invite" }
  /** 마을 밖에서 온 편지 읽기 (12.25부터) */
  | { kind: "readGuest"; letter: GuestLetter; firstOpen: boolean }
  // 트리 장식 바꾸기: 트리 전체 보기에서 누른 장식의 자리 번호 (Task 027)
  | { kind: "ornament"; slot: number }
  | { kind: "howto" }
  // 커플 마을의 질문지(12.25 전)와 둘의 답 보기(12.25 이후) — Task 018
  // editStep: 편지함에서 내 답 [고치기]로 열면 그 질문 한 장만 (12.4)
  | { kind: "couple"; editStep?: number }
  | { kind: "coupleResults" };

/**
 * 내 집 레벨 업 알림 문구 (12.4 사용자 요청: 집이 업그레이드돼도 알림이 없음)
 *  - away: 없는 동안 올랐을 때 다시 들어오면 위쪽 배너
 *  - live: 마을을 보고 있는 동안 올랐을 때 위쪽 배너 (+ 가운데 작은 폭죽 "Lv.n!")
 */
const HOUSE_UP_TEXT: Record<Locale, { away: string; live: string }> = {
  ja: { away: "留守の間に、家がレベルアップしました", live: "手紙が届いて、家がレベルアップ！" },
  ko: { away: "없는 동안 내 집이 레벨 업했어요", live: "편지가 와서 내 집이 레벨 업했어요" },
  en: { away: "Your house leveled up while you were away", live: "New letter! Your house leveled up" },
  zh: { away: "你不在的时候，你的家升级了", live: "收到新的信，你的家升级了！" },
  "zh-TW": { away: "你不在的時候，你的家升級了", live: "收到新的信，你的家升級了！" },
};

export default function VillageView({ id, options, village: realVillage, level, treeView, notice, liveWalk, paperSales }: VillageViewProps) {
  // 개발용 홍보 영상 촬영 모드 (?shoot=C13&lang=ko). 연습용 마을에서만 켜지고, 클립표(lib/trailer/clips.ts)대로 움직입니다.
  // clip이 없으면(평소) 아래 코드는 모두 지금까지와 똑같이 동작합니다
  const clip = realVillage ? undefined : findClip(options.shoot);
  const shootLang = options.lang ?? "ko";
  // 화면 언어와 하늘(아침·밤): 메뉴에서 바꾸고, 이 브라우저에 기억해 둡니다 (11.25 사용자 요청)
  // (이 화면은 브라우저에서만 그려져서, 처음 값을 바로 저장 공간에서 읽어도 서버와 어긋나지 않습니다)
  // 촬영 모드에서는 클립이 정한 언어·하늘로 시작합니다 (저장하지 않음)
  const [locale, setLocale] = useState<Locale>(() => (clip ? shootLang : loadLocale()));
  const [sky, setSky] = useState<SkyMode>(() => (clip ? clip.sky : loadSky()));
  const t = getMessages(locale);
  const changeLocale = useCallback((next: Locale) => {
    setLocale(next);
    saveLocale(next);
  }, []);
  const changeSky = useCallback((next: SkyMode) => {
    setSky(next);
    saveSky(next);
  }, []);
  // 페이지 전체의 언어 표시(<html lang>)도 맞춰 둡니다 (화면 읽기 도구·글꼴 선택에 쓰임)
  useEffect(() => {
    document.documentElement.lang = htmlLang(locale);
  }, [locale]);
  // 연습용 마을의 가짜 데이터 (진짜 마을이면 쓰지 않습니다)
  const dummyVillage = useMemo(() => {
    if (!clip) return getDummyVillage({ id, n: options.n, level: options.level, couple: options.couple, guest: options.guest, cap: options.cap });
    // 커플 클립(clip.couple)은 둘만 사는 커플 마을 (하트 우체통)
    const shot = getDummyVillage({
      id,
      // 클립이 6채보다 많은 집을 정했으면 그만큼 (X 광고 사진의 8채 마을, 12.12)
      n: clip.couple ? 2 : Math.max(SHOOT_RESIDENTS, clip.residents ?? 0),
      level: clip.level,
      names: clip.names ?? SHOOT_NAMES[shootLang],
      couple: clip.couple,
    });
    return {
      ...shot,
      name: clip.villageName ?? shot.name,
      // 클립이 정한 집 단계: 집마다(houseLevels) 또는 내 집만(myHouse, 나 = 0번 주민, 다른 집은 0단계)
      guestLevels: clip.houseLevels
        ? Object.fromEntries(shot.residents.map((r, i) => [r.id, clip.houseLevels?.[i] ?? 0]))
        : clip.myHouse === undefined
          ? shot.guestLevels
          : { [shot.residents[0].id]: clip.myHouse },
    };
  }, [id, options.n, options.level, options.couple, options.guest, options.cap, clip, shootLang]);
  // 진짜 마을(서버가 데이터베이스에서 읽어 준 값)이 있으면 그것을, 없으면 가짜 마을을 그립니다.
  // 두 쪽의 모양이 같아서(lib/village/data.ts) 아래 코드는 어느 쪽인지 신경 쓰지 않아도 됩니다
  // 촬영 모드: 보이는 집(주민) 수. 사용법 영상 1편(HT1c)에서 친구 집이 하나씩 생기는 연출에 씁니다 (내 집은 늘 0번)
  const [shootResidents, setShootResidents] = useState(() => clip?.residents ?? SHOOT_RESIDENTS);
  const shownDummy = useMemo(
    () => (clip && shootResidents < dummyVillage.residents.length ? { ...dummyVillage, residents: dummyVillage.residents.slice(0, shootResidents) } : dummyVillage),
    [clip, shootResidents, dummyVillage],
  );
  const village: VillageData = realVillage ?? shownDummy;

  // 장식 단계와 트리 보기: 화면 안에서 바뀌는 값(state)이고, props로 주면 그 값이 우선합니다
  const [devLevel, setDevLevel] = useState(village.level);
  // 마을 밖 편지로 바뀐 주민별 집 단계 { 사용자 번호: 1~5 } (안 B, 12.3). 상자(ref)에는 "지금 보이는 값"을 담아 비교에 씁니다
  const [guestLevels, setGuestLevels] = useState<GuestLevels>(village.guestLevels);
  const shownGuestLevels = useRef(guestLevels);
  const [treeViewState, setTreeViewState] = useState(options.tree);
  // 진짜 마을의 진행 숫자: "지금까지 한 일의 개수"(편지 수). 편지를 쓰거나 지울 때마다 다시 읽어 옵니다.
  // 써야 할 개수(required)는 "정원과 주민 수 중 큰 쪽"으로 정해지고, 진행률(%)과 장식 단계는 이 둘로 계산합니다 (lib/decor/progress.ts)
  const [doneCount, setDoneCount] = useState(village.doneCount);
  // 주민 수: 처음에는 화면에 그린 주민 수이고, 진행 숫자를 다시 읽을 때 서버 값으로 맞춥니다.
  // (화면을 열어 둔 사이에 새 주민이 들어오면 써야 할 편지 수가 늘어나므로, 옛 주민 수로 계산하면 진행률이 실제보다 높게 나옵니다)
  const [liveResidentCount, setLiveResidentCount] = useState(village.residents.length);
  const residentCount = Math.max(liveResidentCount, village.residents.length);
  // 정원: 주민이 정원을 넘으면 데이터베이스가 정원을 올리므로, 진행 숫자를 다시 읽을 때 함께 맞춥니다
  // 💡 12.4부터 만든 사람이 정원을 "줄일" 수 있어서, 예전처럼 "처음 값과 다시 읽은 값 중 큰 쪽"을 쓰지 않고
  //    가장 최근에 알게 된 값(liveCapacity)을 그대로 씁니다.
  const [liveCapacity, setLiveCapacity] = useState(village.capacity);
  // 서버에서 마을 정보를 다시 받아(router.refresh) 정원이 바뀌어 오면 그 값으로 맞춥니다.
  // (React 공식 문서의 "props가 바뀔 때 state 맞추기" 방법: 이전 값을 기억해 두고 다를 때만 바꿉니다)
  const [capacityFromServer, setCapacityFromServer] = useState(village.capacity);
  if (capacityFromServer !== village.capacity) {
    setCapacityFromServer(village.capacity);
    setLiveCapacity(village.capacity);
  }
  const required = requiredCount(village.kind, residentCount, liveCapacity);
  // 정원을 고를 수 있는 범위 (친구 마을만, 커플 마을은 null → 메뉴에 정원 줄을 보이지 않음)
  const capRange = capacityRange(village.kind, residentCount);
  // 장식 단계: 진짜 마을은 지금 진행률로 계산, 연습용 마을(과 ?dev 슬라이더)은 화면 안의 값
  // 💡 연습용 커플 마을(?couple=1)도 진짜처럼 "한 개수"로 계산합니다. 질문에 답할 때마다 5%씩 오르는 것을 확인하기 위해서입니다
  const countsProgress = (realVillage !== undefined || village.kind === "couple") && !options.dev;
  const decorLevel = level ?? (countsProgress ? computeDecorLevel(doneCount, required) : devLevel);
  // 진행률(%): 진짜 마을은 편지 수로 계산, 연습용 마을은 장식 단계 × 10
  const percent = countsProgress ? progressPercent(doneCount, required) : decorLevel * 10;
  // 트리 장식: 마을 단계에 따라 자동으로 달리고, 주민이 바꾼 자리는 바꾼 디자인으로 그립니다.
  // 연습용 마을에서는 바꾼 디자인을 이 화면에만 기억합니다 (새로고침하면 처음으로)
  const [ornamentDesigns, setOrnamentDesigns] = useState(clip?.designs ?? village.ornamentDesigns);
  const treeOrnaments = useMemo(() => buildTreeOrnaments(decorLevel, ornamentDesigns), [decorLevel, ornamentDesigns]);
  // 장식 바꾸기 창에서 고르는 중인 모습 (저장 전). 트리에 미리 보여 주고, 바꾸지 않고 닫으면 버립니다
  const [ornamentDraft, setOrnamentDraft] = useState<{ slot: number; design: OrnamentDesign } | null>(null);
  const isTreeView = treeView ?? treeViewState;

  // 겹침 창과 안내 메시지(토스트)
  // ?customize=1로 들어오면(입주 직후 흐름) 꾸미기 창을 바로 엽니다
  // (닉네임은 마을을 만들 때·초대받아 들어올 때 이미 정했습니다. 여기서는 메뉴에서 바꿀 때만 창이 뜹니다)
  const [overlay, setOverlay] = useState<OverlayState>(
    options.customize ? { kind: "customize" } : null,
  );
  const closeOverlay = useCallback(() => setOverlay(null), []);
  // ?customize=1은 "입주 직후 한 번만" 쓰는 표시라서, 창을 연 뒤 주소에서 지웁니다 (12.4 피드백)
  // 💡 지우지 않으면 휴대폰 브라우저가 이 주소를 기억해 두었다가 다시 열 때마다 꾸미기 창이 또 뜹니다
  //    (방문 기록·탭 복원·홈 화면 바로가기·새로고침 모두 같은 주소로 들어옴)
  // 💡 replaceState: 화면을 새로 불러오지 않고 주소창의 글자만 바꿉니다. 뒤로 가기 기록도 늘지 않습니다
  // (12.7) ?joined=1(로그인 전에 옷을 입히고 막 입주함)도 같은 이유로 지웁니다
  useEffect(() => {
    if (!options.customize && !options.joined) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("customize") && !url.searchParams.has("joined")) return;
    url.searchParams.delete("customize");
    url.searchParams.delete("joined");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [options.customize, options.joined]);
  // 장식 바꾸기 창이 열려 있는지 (땅 누르기 처리에서 씁니다. 매번 함수를 새로 만들지 않으려고 ref에 둡니다)
  const ornamentOpen = useRef(false);
  // 꾸미기 중인지 (꾸미기 중에는 땅을 눌러도 걷지 않습니다)
  const dressOpen = useRef(false);
  useEffect(() => {
    ornamentOpen.current = overlay?.kind === "ornament";
    dressOpen.current = overlay?.kind === "customize";
  }, [overlay]);
  // 장식 단계가 올라간 순간: "몇 % 달성, 새 장식은 무엇"을 알려 주는 글자를 띄웁니다 (처음 들어왔을 때·내려갈 때는 띄우지 않음)
  // 💡 화면을 그리는 도중에 이전 값과 비교해 상태를 맞추는 방법입니다 (React가 권하는 방식)
  const [seenDecorLevel, setSeenDecorLevel] = useState(decorLevel);
  const [levelUp, setLevelUp] = useState<{ id: number; level: number } | null>(null);
  if (decorLevel !== seenDecorLevel) {
    setSeenDecorLevel(decorLevel);
    setLevelUp(decorLevel > seenDecorLevel ? { id: (levelUp?.id ?? 0) + 1, level: decorLevel } : null);
  }
  const clearLevelUp = useCallback(() => setLevelUp(null), []);
  // 화면에 띄울 트리 단계 폭죽. 촬영 모드에서는 띄우지 않습니다 (감독이 준비하며 단계를 잠깐 올렸다 내린 것이 찍히지 않게)
  const decorUp = clip ? null : levelUp;
  // 진행률 게이지 (F008): 알약을 누르면 화면 아래에 장식 길이 뜨고(다시 누르면 닫힘), 달성한 그림을 누르면 마을에서 그 장식이 깜빡입니다
  const toggleGauge = useCallback(() => setOverlay((prev) => (prev?.kind === "gauge" ? null : { kind: "gauge" })), []);
  const pickGaugeStage = (stage: number) => {
    // 띠를 열어 둔 사이 진행률이 내려갔을 수 있으므로, 누른 순간에 다시 확인합니다. 화면(카메라)은 움직이지 않습니다 [확정 11.24]
    if (isReached(decorLevel, stage)) blinkStage(stage);
  };
  // 안내(notice)를 받고 들어왔으면 처음부터 그 문구를 띄워 둡니다
  const [toast, setToast] = useState<ToastMessage | null>(
    notice === "not_resident" ? { id: 0, text: t.notResidentNotice } : null,
  );
  const clearToast = useCallback(() => setToast(null), []);
  const showToast = useCallback((text: string) => setToast((prev) => ({ id: (prev?.id ?? 0) + 1, text })), []);

  // 걸어갈 목표: React 상태가 아니라 작은 보관함에 넣습니다. (11.26 성능)
  // 땅을 누를 때 이 화면 전체가 아니라 캐릭터와 "누른 자리 표시"만 다시 그려집니다 → lib/village/walkStore.ts
  const [walkStore] = useState(createWalkStore);
  // 감정표현 꽃잎 메뉴 (Task 029-3): 내 캐릭터 머리 위의 😊 배지를 누르면 열립니다
  const [wheelOpen, setWheelOpen] = useState(false);
  // 땅 누르기 처리에서 읽으려고 ref에도 둡니다 (매번 함수를 새로 만들지 않게)
  const wheelOpenRef = useRef(false);
  useEffect(() => {
    wheelOpenRef.current = wheelOpen;
  }, [wheelOpen]);
  // 내 캐릭터가 화면 어디에 보이는지 (Player.tsx가 매 장면 값만 고침). 머리 위 배지와 꽃잎 메뉴 자리에 씁니다
  const [characterScreen] = useState(createCharacterScreen);
  const handleGroundPointerDown = useCallback(
    (point: { x: number; z: number }) => {
      // 장식 바꾸기 창이 열려 있을 때 땅을 누르면: 걷지 않고 창만 닫습니다 (바꾸던 것은 취소)
      // 💡 이 창은 뒤를 덮지 않아서 마을을 누를 수 있는데, 창을 닫으려다 캐릭터가 걸어가 버리지 않게 합니다
      // 꾸미기 중(12.10 E2): 고르기 화면 빈 곳을 눌러도 캐릭터가 걸어가 버리지 않게 아무것도 하지 않습니다
      if (dressOpen.current) return;
      if (ornamentOpen.current) {
        setOrnamentDraft(null);
        setOverlay(null);
        return;
      }
      // 감정표현 꽃잎 메뉴가 열려 있을 때도: 걷지 않고 메뉴만 접습니다 (Task 029-3)
      if (wheelOpenRef.current) {
        setWheelOpen(false);
        return;
      }
      walkStore.set(point);
    },
    [walkStore],
  );

  const slots = useMemo(() => houseSlots(village.residents.length), [village.residents.length]);
  const villageRadius = ringRadius(village.residents.length);

  // 우체통 자리 목록 (id = 주민 id). 가까이 가면 뜨는 버튼과 "우체통 눌러서 걸어가기"에 씁니다
  const mailboxSpots: Spot[] = useMemo(
    () => village.residents.map((r, i) => ({ id: r.id, x: slots[i].mailbox.x, z: slots[i].mailbox.z })),
    [village.residents, slots],
  );
  // 지금 캐릭터 가까이에 있는 우체통의 주인 (없으면 null)
  const [nearMailbox, setNearMailbox] = useState<string | null>(null);

  // 우체통을 누르면: 바로 창을 열지 않고 캐릭터가 우체통 앞으로 걸어갑니다.
  // 도착하면 우체통 위에 "편지 쓰기" 말풍선 버튼이 뜹니다 (11.25 사용자 요청: A안)
  const handleMailboxSelect = useCallback(
    (residentId: string) => {
      const spot = mailboxSpots.find((s) => s.id === residentId);
      if (!spot) return;
      const p = approachPoint(spot);
      walkStore.set(p);
    },
    [mailboxSpots, walkStore],
  );

  // 초대 링크: 이 마을의 초대 코드로 주소를 만듭니다 (초대 창이 열려 있을 때만. 서버에서 그릴 때는 window가 없기 때문)
  // 지금 화면 언어를 링크에 담습니다 → 미리보기와 받는 사람의 첫 화면이 같은 언어로 나옵니다
  // 촬영 모드에서는 운영 주소와 진짜처럼 생긴 코드로 보여 줍니다 (localhost·"demo"가 영상에 나오지 않게)
  const inviteLink =
    overlay?.kind === "invite"
      ? clip
        ? inviteUrl(SHOOT_INVITE_ORIGIN, SHOOT_INVITE_CODE, locale)
        : inviteUrl(window.location.origin, village.inviteCode, locale)
      : "";

  // 이름표: 내 집은 "내 집"이라고, 나머지는 주민 이름을 집 위(높이 6, 2층집은 더 위)에 띄웁니다. 마을 밖 편지 5단계 집은 금색 이름표
  // (useMemo·useCallback: 값이 같으면 같은 것을 다시 써서, 3D 장면이 "바뀐 게 없다"고 알아채게 합니다)
  const nameTags: NameTagData[] = useMemo(
    () =>
      village.residents.map((r, i) => ({
        id: r.id,
        label: r.isMe ? t.myHouse : r.name,
        isMe: r.isMe,
        gold: (guestLevels[r.id] ?? 0) >= GUEST_LOOK_LEVEL.gold,
        // 4단계 2층집은 지붕이 올라간 만큼 이름표도 같이 올립니다 (12.4)
        position: [slots[i].x, 6 + (isTwoStory(guestLevels[r.id] ?? 0) ? UPPER_FLOOR_LIFT : 0), slots[i].z],
      })),
    [village.residents, slots, t.myHouse, guestLevels],
  );

  // ── 함께 걷기 (Task 025): 같은 마을에 접속해 있는 다른 주민들 ──
  // 다른 주민의 자리·목표 보관함. 3D가 직접 읽으므로, 누가 걸어도 이 화면 전체는 다시 그려지지 않습니다
  const [remoteStore] = useState(createRemoteStore);
  // 접속 중인 주민 목록 (캐릭터를 그리지 않는 9번째 접속자도 포함). 집 이름표의 초록 점에 씁니다
  const [onlineStore] = useState(createOnlineStore);
  // 감정표현(Task 029): 누가 어떤 감정표현을 하는 중인지. 3D가 직접 읽으므로 눌러도 이 화면 전체는 다시 그려지지 않습니다
  const [emoteStore] = useState(() => createEmoteStore());
  // 화면을 떠날 때 말풍선 타이머를 멈춥니다
  useEffect(() => () => emoteStore.clear(), [emoteStore]);
  // 함께 인사(Task 030): 지금 떠 있는 인사 요청들. 위쪽 카드만 이 보관함을 읽어 다시 그려집니다
  const [greetStore] = useState(() => createGreetStore());
  useEffect(() => () => greetStore.clear(), [greetStore]);
  // 내 캐릭터가 처음 서 있을 자리: 진짜 마을에서는 사람마다 조금씩 다른 자리 (모두 한 점에 겹쳐 서지 않게)
  const myId = realVillage?.residents.find((r) => r.isMe)?.id;
  // 촬영 모드에서는 클립이 정한 자리에 섭니다
  const playerStart = useMemo(() => (myId ? spawnPoint(myId) : clip ? clip.start(slots) : undefined), [myId, clip, slots]);
  // 개발용 가짜 주민 (?ghosts=5&ghostwalk=1). 실시간 통신 없이 다른 주민 그리기를 확인·측정합니다
  const residentTotal = village.residents.length;
  // 촬영 모드에서는 클립이 정한 수의 가짜 주민이 걸어 다닙니다
  const ghostCount = clip ? (clip.ghostSpots?.length ?? clip.ghosts ?? 0) : options.ghosts;
  const ghostWalk = clip ? true : options.ghostwalk;
  // ?ghostemote=1: 가짜 주민이 몇 초마다 감정표현 (촬영 모드에서는 하지 않음)
  const ghostEmote = !clip && options.ghostemote;
  useEffect(() => {
    // 정해진 자리에 서는 가짜 주민(ghostSpots)은 아래 촬영용 효과가 따로 세웁니다
    if (ghostCount <= 0 || clip?.ghostSpots) return;
    return startGhosts({
      store: remoteStore,
      count: ghostCount,
      walk: ghostWalk,
      obstacles: buildObstacles(slots),
      boundsRadius: walkRadius(residentTotal),
      emoteStore: ghostEmote ? emoteStore : undefined,
      greetStore: ghostEmote ? greetStore : undefined,
      // ?ghostaccept=2: 내 인사 요청을 가짜 주민 2명이 차례로 받음 (여럿이 하이파이브할 때 확인용)
      greetAccepts: options.ghostaccept,
      // 촬영 모드: 가짜 주민이 걷는 길을 바꿔 볼 수 있습니다 (?ghostseed=숫자, 없으면 클립에 적힌 값)
      seed: clip ? Number(new URLSearchParams(window.location.search).get("ghostseed")) || clip.ghostSeed : undefined,
    });
  }, [ghostCount, ghostWalk, ghostEmote, options.ghostaccept, emoteStore, greetStore, remoteStore, slots, residentTotal, clip]);
  // 촬영 모드의 정해진 자리 가짜 주민 (clip.ghostSpots, 하이파이브 샷): from에 세워 두고, 촬영이 시작되면 to로 한 걸음 걸어와 그쪽을 봅니다
  // (처음 받은 자리에는 바로 서고 그다음 목표부터 걸어가므로, 아래 __photoBuddy와 같은 방법으로 두 번에 나눠 보냅니다)
  useEffect(() => {
    const spots = clip?.ghostSpots;
    if (!spots) return;
    spots.forEach((s, i) => remoteStore.upsert(ghostId(i), { x: s.from.x, z: s.from.z, tx: s.from.x, tz: s.from.z }));
    const timer = setInterval(() => {
      if (shootState.start === null || shootTime() < 0.1) return;
      clearInterval(timer);
      spots.forEach((s, i) => remoteStore.upsert(ghostId(i), { x: s.from.x, z: s.from.z, tx: s.to.x, tz: s.to.z }));
    }, 50);
    return () => {
      clearInterval(timer);
      spots.forEach((_, i) => remoteStore.remove(ghostId(i)));
    };
  }, [clip, remoteStore]);
  // 사진 촬영 전용 (window.__photoBuddy): 내 캐릭터 옆에 함께 설 친구 캐릭터 한 명.
  // from에서 to로 한 걸음 걸어와서 to 쪽을 보고 섭니다 (캐릭터는 걸어온 방향을 봅니다)
  useEffect(() => {
    const buddy = clip && typeof window !== "undefined" ? window.__photoBuddy : undefined;
    if (!buddy) return;
    // 처음 받은 자리에는 바로 서고, 그다음 목표부터 걸어갑니다. 그래서 먼저 from에 세우고,
    // 촬영이 시작된 뒤(shootState.start가 생긴 뒤)에 to로 보냅니다. (불러오는 동안 보내면 걷지 않고 그 자리로 바로 옮겨져서 방향이 안 바뀜)
    remoteStore.upsert(PHOTO_BUDDY_ID, { x: buddy.from.x, z: buddy.from.z, tx: buddy.from.x, tz: buddy.from.z });
    const timer = setInterval(() => {
      if (shootState.start === null || shootTime() < 0.1) return;
      clearInterval(timer);
      remoteStore.upsert(PHOTO_BUDDY_ID, { x: buddy.from.x, z: buddy.from.z, tx: buddy.to.x, tz: buddy.to.z });
    }, 50);
    return () => clearInterval(timer);
  }, [clip, remoteStore]);
  // 다른 주민 캐릭터의 머리 위 이름표에 쓸 이름 (주민 id → 이름). 가짜 주민의 이름도 함께 넣습니다
  const remoteNames = useMemo(() => {
    const names: Record<string, string> = ghostCount > 0 ? ghostNames(ghostCount) : {};
    // 촬영 모드: 가짜 주민 이름도 그 언어의 이름으로
    if (clip) {
      const list = clip.ghostNames ?? SHOOT_GHOST_NAMES[shootLang];
      for (let i = 0; i < ghostCount; i++) names[ghostId(i)] = list[i % list.length];
    }
    for (const r of village.residents) if (!r.isMe) names[r.id] = r.name;
    return names;
  }, [village.residents, ghostCount, clip, shootLang]);

  // 다른 주민 캐릭터의 꾸미기 값 (주민 id → 값). 꾸민 적 없는 주민은 넣지 않습니다(기본 모습으로 그려짐).
  // 가짜 주민은 서로 다른 옷을 입혀 여러 모습을 한눈에 볼 수 있게 합니다
  const remoteParts = useMemo(() => {
    const map: Record<string, CharacterParts> = {};
    // 촬영 클립이 머리 색을 정했으면 가짜 주민 모두 그 색으로
    const hairColor = clip?.ghostHairColor;
    for (let i = 0; i < ghostCount; i++) {
      // 촬영 클립이 바꿀 칸(머리 색·하의 등)을 정했으면 그 칸만 덮어씁니다 (F3ja)
      const parts = { ...partsFromSeed(ghostId(i)), ...clip?.ghostPartsPatch?.[i] };
      // 개발용 ?pets=1: 가짜 주민에게 펫을 종류별로 돌아가며 붙입니다 (12.10)
      if (options.pets) parts.pet = PET_KEYS[i % PET_KEYS.length];
      map[ghostId(i)] = hairColor ? { ...parts, hairColor } : parts;
    }
    for (const r of village.residents) if (!r.isMe && r.characterParts) map[r.id] = r.characterParts;
    const buddy = clip && typeof window !== "undefined" ? window.__photoBuddy : undefined;
    if (buddy) map[PHOTO_BUDDY_ID] = buddy.parts;
    return map;
  }, [village.residents, ghostCount, clip, options.pets]);

  // 3D 모델 파일을 받는 중인지 (drei가 다운로드 진행 상황을 알려 줍니다)
  const { active } = useProgress();

  // "이용 방법" 안내: 이 브라우저로 마을에 처음 들어온 사람에게 한 번 자동으로 띄웁니다.
  // - 3D 그림을 다 불러온 뒤(active가 false), 다른 창이 없을 때만 띄웁니다
  //   (입주 직후에는 꾸미기 창이 먼저 열려 있으므로, 그 창을 닫은 뒤에 뜹니다)
  // - 닫을 때 "봤음"을 기억해 두어 다시는 자동으로 뜨지 않습니다 (메뉴의 "이용 방법"으로 다시 볼 수 있습니다)
  const noOverlay = overlay === null;
  // 이 마을에 막 입주했는지(?customize=1). 그러면 다른 마을에서 이미 봤더라도 이용 방법을 한 번 더 보여 줍니다 (12.4)
  // 💡 "봤음" 기억은 브라우저 하나에 하나뿐이라, 마을이 이미 있는 사람은 새 마을에 초대받아도 안내가 뜨지 않았습니다.
  // 💡 ref: 값이 바뀌어도 화면을 다시 그리지 않는 상자. 이용 방법을 닫으면 false로 바꿔 다시 뜨지 않게 합니다
  // (12.7) ?joined=1: 로그인 전에 옷을 입히고 막 입주한 사람 (꾸미기 창 없이 바로 이용 방법)
  const introOnJoin = useRef(options.customize || options.joined);
  useEffect(() => {
    if (clip || active || !noOverlay || (!introOnJoin.current && loadIntroSeen(village.kind))) return;
    const timer = setTimeout(() => setOverlay((prev) => prev ?? { kind: "howto" }), INTRO_DELAY_MS);
    return () => clearTimeout(timer);
  }, [clip, active, noOverlay, village.kind]);
  // 업데이트 소식 (12.5): 마지막으로 본 소식 id (이 브라우저에 기억). 영상 촬영 화면에서는 빨간 점을 띄우지 않습니다
  const [newsSeen, setNewsSeen] = useState<string | null>(() => {
    if (clip) return LATEST_NEWS_ID;
    // 처음 온 기기: 가장 최근 소식 하나만 새 소식으로 (메뉴를 열면 그때 본 것으로 저장됩니다)
    return loadNewsSeen() ?? firstVisitSeenId(NEWS_SORTED);
  });
  // 메뉴를 연 "그 순간"의 기억: 메뉴 안 카드는 이 값으로 NEW를 붙입니다 (열자마자 본 것으로 바꿔도 NEW가 남게)
  const [menuNewsSeen, setMenuNewsSeen] = useState<string | null>(null);
  const openMenu = useCallback(() => {
    // 메뉴를 열면 맨 위 카드에 소식이 보이므로, 이때 모든 소식을 본 것으로 기억합니다
    setMenuNewsSeen(newsSeen);
    if (LATEST_NEWS_ID !== null) {
      saveNewsSeen(LATEST_NEWS_ID);
      setNewsSeen(LATEST_NEWS_ID);
    }
    setOverlay({ kind: "menu" });
  }, [newsSeen]);
  const closeHowTo = useCallback(() => {
    // 커플 마을의 이용 방법은 따로 기억합니다 (lib/village/preferences.ts)
    saveIntroSeen(village.kind);
    introOnJoin.current = false;
    setOverlay(null);
  }, [village.kind]);

  // D-day: 처음 한 번만 현재 시각으로 계산 (이 화면은 브라우저에서만 그려져서 서버와 어긋나지 않음)
  // 개발용 ?date= 값이 있으면 그 날짜인 것처럼 보여 줍니다 (12.25 연출 확인용, Task 021)
  const [now, setNow] = useState(() => parseDevDate(clip?.date ?? options.date) ?? new Date());
  const dday = daysUntilChristmas(now);
  // 크리스마스 연출 구간: 12.25 전 / 12.25~12.26 / 12.27 이후
  const phase = christmasPhase(now);
  // 화면을 켜 둔 채 구간이 바뀌는 순간(12.25 0시, 12.27 0시)을 넘기면 그때 다시 계산합니다
  useEffect(() => {
    const wait = msUntilNextPhase(now);
    // 💡 setTimeout은 약 24.8일(2,147,483,647ms)보다 긴 시간을 못 기다려서, 그보다 멀면 예약하지 않습니다
    if (wait === null || wait > 2_147_000_000) return;
    const timer = setTimeout(() => setNow(new Date(now.getTime() + wait)), wait);
    return () => clearTimeout(timer);
  }, [now]);

  // 마을 이름 (Task 032): 주민이면 누구나 바꿀 수 있어서, 화면을 연 사이에도 바뀔 수 있습니다.
  // 바뀐 이름을 화면에 바로 보이려고 "어떤 이름(from)을 무엇(to)으로 바꿨는지"를 기억합니다.
  // 💡 서버에서 마을을 다시 읽어(router.refresh) 새 이름이 들어오면 from이 달라지므로, 그때부터는 서버 값을 그대로 씁니다
  const [renamed, setRenamed] = useState<{ from: string; to: string } | null>(null);
  const villageName = renamed && renamed.from === village.name ? renamed.to : village.name;
  // 진행 숫자를 다시 읽을 때(아래 refreshProgress) "지금 보이는 이름"과 비교하려고 상자(ref)에도 담아 둡니다
  const shownName = useRef(villageName);
  useEffect(() => {
    shownName.current = villageName;
  }, [villageName]);

  // ── 마을 목록 (F017, Task 017) ──
  // 목록은 창을 열 때마다 새로 읽습니다 (다른 사람이 입주하거나 편지를 쓰면 주민 수·진행률이 바뀌기 때문에 기억해 두지 않습니다)
  const [villageList, setVillageList] = useState<{ status: "loading" | "ready" | "error"; rows: MyVillageRow[] | null }>({
    status: "loading",
    rows: null,
  });
  // 가장 마지막에 보낸 요청의 번호. 창을 빠르게 여러 번 열었을 때, 늦게 도착한 옛 답이 새 답을 덮어쓰지 않게 합니다
  const villageRequest = useRef(0);
  const openVillages = useCallback(() => {
    setOverlay({ kind: "villages" });
    if (village.isDemo) {
      // 연습용 마을: 데이터베이스를 부르지 않고 가짜 목록을 보여 줍니다.
      // 연습용 마을은 진행률을 "장식 단계 × 10%"로 보여 주므로(화면 위 숫자), 목록의 첫 칸도 같은 값이 나오게 쓴 개수를 거꾸로 계산합니다
      setVillageList({
        status: "ready",
        rows: dummyVillageRows({ id: village.id, name: village.name, residentCount, doneCount: Math.ceil((required * decorLevel) / 10) }),
      });
      return;
    }
    const request = ++villageRequest.current;
    setVillageList({ status: "loading", rows: null });
    void fetchMyVillages().then((rows) => {
      if (request !== villageRequest.current) return;
      setVillageList(rows ? { status: "ready", rows } : { status: "error", rows: null });
    });
  }, [village.isDemo, village.id, village.name, residentCount, required, decorLevel]);
  const villageItems = useMemo(
    () => (villageList.rows ? toVillageList(villageList.rows, village.id) : null),
    [villageList.rows, village.id],
  );
  const selectVillage = useCallback(
    (villageId: string) => {
      // 지금 보고 있는 마을을 누르면 창만 닫습니다
      if (villageId === village.id) {
        closeOverlay();
        return;
      }
      if (village.isDemo) {
        showToast(t.villageDemoNotice);
        return;
      }
      // 💡 일부러 "새로 열기"로 이동합니다. 마을이 바뀌면 집·주민·편지·실시간 연결이 모두 달라지는데,
      //    화면이 기억하고 있는 값(useState)은 부드러운 이동(router.push)으로는 새 마을 값으로 바뀌지 않기 때문입니다.
      //    이동하면 문지기(proxy.ts)가 "마지막으로 들어간 마을"도 새 마을로 바꿔 기억합니다.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/village/${encodeURIComponent(villageId)}`);
    },
    [village.id, village.isDemo, closeOverlay, showToast, t.villageDemoNotice],
  );
  const me = village.residents.find((r) => r.isMe);
  // 마을 밖 편지로 바뀐 내 집 단계 (0~5, 안 B 12.3)
  const myGuestLevel = (me && guestLevels[me.id]) || 0;

  // ── 편지 ──
  // 진짜 마을: 데이터베이스에 저장합니다 (lib/letters/store.ts). 처음 목록은 서버가 읽어 준 값
  // 연습용 마을: 이 브라우저에만 저장하는 가짜 편지 (lib/dummy/letters.ts)
  //
  // lettersClosed: 편지 보내기가 끝났는지. 진짜 마을은 데이터베이스의 잠금 시각을 따르고,
  //   화면이 열려 있는 동안 마감이 지나 저장이 거절되면 그때 true로 바꿉니다
  const [lettersClosed, setLettersClosed] = useState(village.lettersClosed);
  // locked = 아직 12.25 전: 받은 편지는 못 읽고, 보낸 편지는 고치거나 지울 수 있습니다
  // (?unlock=1 잠금 풀어 보기는 연습용 마을에서만 듣습니다)
  const locked = realVillage ? !lettersClosed : options.unlock ? false : isLetterLocked(now);

  // ── 내 집 이름표 = 편지 진행률 버튼 (공유 유도 ①, 12.4) ──
  // 내 이름표에 "💌 받은 통수/다음 단계 통수"를 붙이고, 누르면 "스토리로 편지 받기" 시트를 엽니다.
  // 편지를 받을 수 있는 동안(12.25 잠금 전)만 보이고, 잠금이 풀리면 원래 이름표로 돌아갑니다.
  // 진짜 마을: 내가 받은 편지 수(내가 사는 모든 마을의 밖 편지 + 지우지 않은 마을 편지, 질문지 답은 제외, 12.4)를 데이터베이스에서 읽습니다
  // (처음 한 번 + 진행 숫자를 다시 읽을 때 함께).
  // 연습용 마을: 실제 편지가 없어서 지금 단계의 기준 통수로 대신합니다 (개발용 단계 버튼을 따라감)
  const [myHouseLetterCount, setMyHouseLetterCount] = useState<number | null>(null);
  const readsGuestCount = realVillage !== undefined && !village.isDemo && locked;
  useEffect(() => {
    if (!readsGuestCount) return;
    let alive = true;
    void fetchMyHouseLetterCount(village.id).then((count) => {
      if (alive && count !== null) setMyHouseLetterCount(count);
    });
    return () => {
      alive = false;
    };
  }, [readsGuestCount, village.id]);
  // 읽기 전·실패했을 때, 또는 단계보다 작은 값이 오면 단계 기준 통수로 채웁니다
  // 스토리 이미지에 넣을 "내 집 3D 사진"을 찍는 함수 (3D 화면 안의 StoryCapture가 채워 둠, 12.4 A안)
  const storyCaptureRef = useRef<StoryCaptureFn | null>(null);
  const shownGuestCount = Math.max(readsGuestCount ? (myHouseLetterCount ?? 0) : 0, countForLevel(myGuestLevel));
  const tagsWithProgress: NameTagData[] = useMemo(() => {
    // 내 집 단계 "Lv.n"은 언제나 이름표에 붙입니다 (12.4 사용자 요청, 영어 표기 그대로)
    const lv = `Lv.${guestLevel(shownGuestCount)}`;
    // 다른 주민 집에도 단계만 공개합니다 (12.9 사용자 요청). 받은 편지 수는 비밀이라 붙이지 않습니다
    // 💡 화면에는 원래 주민마다 단계(guestLevels)만 내려오고 편지 수는 내려오지 않습니다
    const otherLv = (tag: NameTagData) => ({ ...tag, progress: `Lv.${guestLevels[tag.id] ?? 0}` });
    if (!locked) return nameTags.map((tag) => (tag.isMe ? { ...tag, progress: lv } : otherLv(tag)));
    const p = guestProgress(shownGuestCount);
    return nameTags.map((tag) => {
      if (!tag.isMe) return otherLv(tag);
      // 마지막 단계는 금색 이름표 + Lv만, 눌러서 자랑하기
      if (p.next === null) return { ...tag, progress: lv, actionLabel: t.myHouseDoneLabel };
      return {
        ...tag,
        progress: `${lv} · 💌 ${p.count}/${p.next}`,
        actionLabel: t.myHouseProgressLabel.replace("{n}", String(p.count)).replace("{next}", String(p.next)),
      };
    });
  }, [nameTags, locked, shownGuestCount, guestLevels, t.myHouseDoneLabel, t.myHouseProgressLabel]);
  const openStoryShareFromTag = useCallback(() => setOverlay({ kind: "storyShare" }), []);

  // 재방문 배너 (Task 020): 없는 동안 새 장식이 달렸거나 편지 잠금이 풀렸으면, 들어온 순간 한 번 알려 줍니다
  // 💡 "들어온 순간"의 값으로 한 번만 정합니다. 들어와 있는 동안 단계가 오르는 것은 LevelUpEffect가 맡습니다
  // live: 마을을 보고 있는 동안 내 집 레벨이 올라 띄운 배너 (문구만 다름, 12.4)
  // 촬영 모드에서는 처음부터 띄우지 않고, 클립이 정한 때에만 띄웁니다 (showHouseRevisit)
  const [revisit, setRevisit] = useState<(NonNullable<RevisitBannerData> & { live?: boolean }) | null>(() =>
    clip ? null : revisitBanner({ seen: loadSeen(id), level: decorLevel, unlocked: !locked, house: myGuestLevel }),
  );
  // 내 집 레벨이 오른 순간의 작은 폭죽 "Lv.n!" (트리 단계의 LevelUpEffect를 그대로 씀)
  const [houseUp, setHouseUp] = useState<{ id: number; level: number } | null>(null);
  const clearHouseUp = useCallback(() => setHouseUp(null), []);
  const closeRevisit = useCallback(() => setRevisit(null), []);
  // 처음 로딩 화면이 걷혔는지. 걷힌 뒤에야 배너를 보여 줍니다 (로딩 화면 뒤에서 8초가 지나 버리지 않게)
  // 💡 한 번 true가 되면 그대로입니다. 밤으로 바꾸거나 단계가 올라 모델을 더 받는 동안에도 배너가 깜빡이지 않습니다
  const [entered, setEntered] = useState(false);
  const markEntered = useCallback(() => setEntered(true), []);
  // 들어와 있는 동안 단계가 또 오르면 그쪽이 더 새 소식이므로 배너는 접습니다 (그리는 도중에 상태를 맞추는 방식)
  if (revisit && levelUp) setRevisit(null);
  // 지금 본 단계를 이 브라우저에 기억해 둡니다. 다음에 들어왔을 때 이 값보다 높으면 "새 장식"입니다
  // 내 집 레벨도 함께 기억합니다 (다음에 들어왔을 때 더 높으면 "없는 동안 레벨 업", 12.4)
  useEffect(() => {
    saveSeen(id, nextSeen(loadSeen(id), decorLevel, !locked, myGuestLevel));
  }, [id, decorLevel, locked, myGuestLevel]);
  const [sentLetters, setSentLetters] = useState<SentLetter[]>(() =>
    // 연습용 커플 마을은 답처럼 편지도 이 화면에서만 기억합니다 (답은 비었는데 편지만 남아 있는 일이 없게)
    // 촬영 모드는 아직 아무에게도 보내지 않은 상태로 시작합니다 (우체통의 "넣었음" 불이 켜지는 순간을 찍기 위해)
    realVillage ? realVillage.sentLetters : dummyVillage.kind === "couple" || clip ? [] : loadSentLetters(id, initialSentLetters(dummyVillage)),
  );
  // 목록을 바꿉니다. 연습용 마을은 이 브라우저의 저장 공간에도 함께 적어 둡니다
  const updateSentLetters = useCallback(
    (next: SentLetter[]) => {
      setSentLetters(next);
      if (!realVillage && dummyVillage.kind !== "couple") saveSentLetters(id, next);
    },
    [id, realVillage, dummyVillage.kind],
  );
  // 편지를 쓰거나 지운 뒤: 진행 숫자를 다시 읽어 진행률·장식을 맞춥니다 (그 사이 다른 주민이 쓴 편지도 함께 반영됨)
  const router = useRouter();
  const shownResidentCount = village.residents.length;
  // 다시 읽기를 부른 순번. 여러 번 겹쳐 불렸을 때 "가장 나중에 부른 것"의 답만 씁니다
  // (먼저 부른 것의 답이 늦게 도착해서, 방금 올라간 트리가 옛 숫자로 되돌아가는 일을 막습니다)
  const progressCall = useRef(0);
  // 마을 밖 편지로 바뀐 주민별 집 단계가 오르면 화면을 바꾸고 알려 줍니다 (진행 숫자를 다시 읽을 때 함께 다시 읽음)
  const applyGuestLevels = useCallback(
    (next: GuestLevels) => {
      const prev = shownGuestLevels.current;
      if (sameGuestLevels(prev, next)) return;
      shownGuestLevels.current = next;
      setGuestLevels(next);
      // 오른 집이 있으면 한 줄 안내: 내 집이 먼저, 아니면 처음 찾은 주민의 집
      const raised = raisedGuestLevels(prev, next);
      // 💡 myId는 진짜 마을에서만 있어서, 연습용 마을에서도 되도록 "isMe 주민"으로 찾습니다
      const mine = raised.find((r) => r.userId === me?.id);
      const other = raised.map((r) => ({ ...r, name: village.residents.find((v) => v.id === r.userId)?.name })).find((r) => r.name);
      // 내 집: 작은 토스트 대신 위쪽 배너 + 가운데 폭죽 (12.4 사용자 요청: 놓치기 쉬움)
      if (mine) {
        // 촬영 클립이 배너를 끄라고 하면 가운데 폭죽만 (티저 2)
        if (!clip?.noHouseBanner) setRevisit({ kind: "house", to: mine.level, live: true });
        setHouseUp((prevUp) => ({ id: (prevUp?.id ?? 0) + 1, level: mine.level }));
      } else if (other?.name) showToast(t.guestLevelUpOther.replace("{name}", other.name).replace("{lv}", String(other.level)));
    },
    [me?.id, village.residents, showToast, t.guestLevelUpOther, clip?.noHouseBanner],
  );
  const refreshProgress = useCallback(async () => {
    const call = ++progressCall.current;
    // 트리 장식의 디자인도 함께 다시 읽습니다 (그 사이 다른 주민이 장식을 바꿨을 수 있습니다)
    // 마을 이름도 함께 다시 읽습니다 (그 사이 다른 주민이 이름을 바꿨을 수 있습니다, Task 032)
    // 마을 밖 편지로 바뀐 집 단계도 함께 다시 읽습니다 (안 B: 편지가 오면 새로고침 없이 집이 바뀜)
    // 내 집 이름표의 받은 편지 수도 함께 다시 읽습니다 (단계는 그대로여도 숫자는 바뀔 수 있음, 공유 유도 ①)
    const [next, nextDesigns, nextName, nextGuestLevels, myLetterCount] = await Promise.all([
      fetchProgress(village.id),
      fetchDesigns(village.id),
      fetchVillageName(village.id),
      fetchGuestHouseLevels(village.id),
      readsGuestCount ? fetchMyHouseLetterCount(village.id) : Promise.resolve(null),
    ]);
    if (call !== progressCall.current) return;
    if (myLetterCount !== null) setMyHouseLetterCount(myLetterCount);
    // 내용이 같으면 지금 상자(prev)를 그대로 둡니다 → React가 "바뀐 게 없다"고 보고 화면을 다시 그리지 않습니다
    if (nextDesigns) setOrnamentDesigns((prev) => (sameDesigns(prev, nextDesigns) ? prev : nextDesigns));
    if (nextGuestLevels) applyGuestLevels(nextGuestLevels);
    const change = nextName ? nameChangeNotice(shownName.current, nextName, myId) : null;
    if (change) {
      setRenamed({ from: village.name, to: change.name });
      // 다른 주민이 바꿨으면 누가 바꿨는지 알려 줍니다 (이름을 모르는 사람이면 이름만 조용히 바꿈)
      const who = change.by ? village.residents.find((r) => r.id === change.by)?.name : undefined;
      if (who) showToast(t.villageRenamedBy.replace("{name}", who).replace("{village}", change.name));
    }
    if (!next) return;
    setDoneCount(next.doneCount);
    setLiveResidentCount(next.residentCount);
    setLiveCapacity(next.capacity);
    // 새 주민이 들어와 있으면: 서버에서 마을 정보를 다시 받아 새 집을 그립니다 (화면 전체 새로고침 없이)
    if (next.residentCount > shownResidentCount) router.refresh();
  }, [village.id, village.name, village.residents, myId, shownResidentCount, router, showToast, t.villageRenamedBy, applyGuestLevels, readsGuestCount]);
  // 처음 「초대」를 누를 때는 정원 창을 먼저 거칩니다 (12.4)
  // - 마을을 만든 사람 + 친구 마을 + 이 브라우저에서 아직 안 거쳤을 때만
  // - 연습용 마을은 브라우저에 남기지 않고 이 화면에서만 기억합니다 (새로고침하면 다시 처음처럼 → 확인하기 쉽게)
  const capacityAskedRef = useRef(false);
  // 초대 흐름의 단계 기록 (12.5, 마이그레이션 31). 연습용 마을은 데이터베이스에 없으므로 남기지 않습니다
  const logInviteStep = useCallback(
    (step: InviteStep) => {
      if (!village.isDemo) recordInviteStep(village.id, step);
    },
    [village.isDemo, village.id],
  );
  const openInvite = useCallback(() => {
    const asked = capacityAskedRef.current || (!village.isDemo && loadCapacityAsked(village.id));
    if (capRange !== null && village.isCreator && !asked) {
      logInviteStep("capacity_open");
      setOverlay({ kind: "capacity", next: "invite" });
    } else {
      logInviteStep("invite_open");
      setOverlay({ kind: "invite" });
    }
  }, [capRange, village.isCreator, village.isDemo, village.id, logInviteStep]);
  // 정원 창에서 「친구 초대하기」를 누르면: 거쳤다고 기억하고 초대 창을 엽니다
  const continueToInvite = useCallback(() => {
    capacityAskedRef.current = true;
    if (!village.isDemo) saveCapacityAsked(village.id);
    logInviteStep("capacity_next");
    logInviteStep("invite_open");
    setOverlay({ kind: "invite" });
  }, [village.isDemo, village.id, logInviteStep]);
  // 이용 방법 마지막 단계의 「친구 초대하기」 (12.5): 마을을 만든 사람이 아직 혼자일 때만 보입니다
  // 💡 초대 창을 자동으로 띄우지 않고, 다 읽은 사람이 직접 고르게 합니다 (친구 마을은 여기서도 정원 창을 먼저 거침)
  const offerInviteInHowTo = village.isCreator && residentCount <= 1;
  const inviteFromHowTo = useCallback(() => {
    // 이용 방법은 끝까지 본 것이므로 "봤음"으로 기억합니다 (closeHowTo와 같은 일)
    saveIntroSeen(village.kind);
    introOnJoin.current = false;
    logInviteStep("howto_invite");
    openInvite();
  }, [village.kind, logInviteStep, openInvite]);
  const laterFromHowTo = useCallback(() => logInviteStep("howto_later"), [logInviteStep]);

  // 「다른 친구와도 마을 만들기」 머리 위 말풍선 (12.8, lib/village/newVillagePrompt.ts · PlayerBubble.tsx)
  const [newVillageAsk, setNewVillageAsk] = useState<"show" | null>(
    // 개발용 ?bubble=1: 조건과 상관없이 처음부터 띄웁니다 (진짜 마을에서는 withoutDevOptions가 끔)
    options.bubble ? "show" : null,
  );
  // "내가 만든 마을이 있나?"를 마을에 들어올 때 미리 물어 둡니다 (12.8)
  // 💡 편지를 보낸 뒤에 물으면 서버 대답을 한 번 더 기다려야 해서 말풍선이 늦게 뜹니다.
  //    미리 물어 둔 대답(Promise)을 보관해 두면, 편지 저장이 끝나는 즉시 말풍선을 띄울 수 있습니다.
  const createdVillageCheck = useRef<Promise<boolean> | null>(null);
  const myResidentId = me?.id;
  useEffect(() => {
    if (!realVillage || !myResidentId || village.isCreator || village.isDemo || newVillagePromptSeen()) return;
    createdVillageCheck.current ??= hasCreatedVillage(myResidentId);
  }, [realVillage, myResidentId, village.isCreator, village.isDemo]);
  // 첫 새 편지를 보낸 직후 부릅니다. 초대받은 사람이고, 아직 본 적 없고, 자기가 만든 마을이 없을 때만 띄웁니다
  const maybeAskNewVillage = useCallback(
    async (userId: string) => {
      if (village.isCreator || village.isDemo || newVillagePromptSeen()) return;
      // 미리 물어 둔 대답이 있으면 그대로 씁니다 (없을 때만 지금 묻기)
      if (await (createdVillageCheck.current ?? hasCreatedVillage(userId))) return;
      // 편지를 보낸 바로 뒤에 띄웁니다 (12.8: 「편지 보냄」 알림을 기다리지 않음)
      markNewVillagePromptSeen();
      logInviteStep("newvillage_shown");
      setNewVillageAsk("show");
    },
    [village.isCreator, village.isDemo, logInviteStep],
  );
  const createFromPrompt = useCallback(() => {
    logInviteStep("newvillage_click");
    setNewVillageAsk(null);
    router.push("/villages/new");
  }, [logInviteStep, router]);
  const laterFromPrompt = useCallback(() => {
    logInviteStep("newvillage_later");
    setNewVillageAsk(null);
  }, [logInviteStep]);
  // 초대하러 가는 길에 열린 정원 창을 그냥 닫으면 기록하고 닫습니다 (메뉴에서 연 정원 창은 기록하지 않음)
  const closeCapacity = useCallback(() => {
    if (overlay?.kind === "capacity" && overlay.next === "invite") logInviteStep("capacity_close");
    setOverlay(null);
  }, [overlay, logInviteStep]);
  // 정원 조절 (12.4): 메뉴의 정원 창에서 저장을 누르면 부릅니다. 줄이면 진행률·장식이 바로 늘어납니다
  const handleCapacitySave = useCallback(async (capacity: number): Promise<boolean> => {
    // 연습용 마을(?cap=): 데이터베이스에 없으므로 화면 안에서만 정원을 바꿉니다
    if (village.isDemo) {
      setLiveCapacity(capacity);
      showToast(t.capacitySaved.replace("{n}", String(capacity)));
      setOverlay(null);
      return true;
    }
    const result = await setVillageCapacity(village.id, capacity);
    if (result.ok) {
      setLiveCapacity(result.capacity);
      showToast(t.capacitySaved.replace("{n}", String(result.capacity)));
      setOverlay(null);
    } else {
      showToast(t.capacityFailed);
    }
    // 성공·실패와 상관없이 서버의 최신 숫자로 한 번 더 맞춥니다 (그 사이 친구가 들어왔을 수도 있음)
    void refreshProgress();
    return result.ok;
  }, [village.id, village.isDemo, showToast, t.capacitySaved, t.capacityFailed, refreshProgress]);
  // 함께 걷기의 실시간 연결: 진짜 마을이고 기능이 켜져 있을 때만 엽니다 (lib/village/useLiveWalk.ts)
  // 화면이 모르는 주민(방금 입주한 사람)의 소식이 오면 진행 숫자를 다시 읽어 새 집을 그립니다
  const residentIds = useMemo(() => village.residents.map((r) => r.id), [village.residents]);
  const live = useLiveWalk({
    enabled: Boolean(liveWalk && realVillage && myId),
    villageId: village.id,
    myId,
    residentIds,
    boundsRadius: walkRadius(residentTotal),
    walkStore,
    remoteStore,
    onlineStore,
    emoteStore,
    greetStore,
    onUnknownResident: refreshProgress,
    // 다른 주민이 편지를 쓰거나 지웠다는 알림이 오면 진행 숫자를 다시 읽어 트리를 바로 바꿉니다
    onProgressChanged: refreshProgress,
  });
  // 감정표현 버튼을 눌렀을 때: 내 화면에서 바로 보여 주고, 같은 마을에 접속한 사람들에게 알립니다 (Task 029)
  // 👋 안녕은 "인사 요청"도 됩니다 (Task 030): 다른 사람들 화면에 [하이파이브] 카드가 뜨고
  //    내 머리 위에는 손이 떠올라 5초 동안 기다립니다 (누가 받으면 그 손에 상대 손이 날아와 짝!).
  //    요청 방송을 받은 쪽은 내가 손 흔드는 것도 함께 보므로, 이때는 감정표현 방송을 따로 보내지 않습니다
  //    (대기 시간은 12.2에 폐기. 손이 떠 있는 5초 동안은 머리 위 배지가 숨어 있어 연달아 보낼 수 없습니다)
  const playEmote = useCallback(
    (kind: EmoteKind) => {
      setWheelOpen(false);
      if (kind === "hello") {
        greetStore.request(walkStore.getPos() ?? playerStart ?? { x: 0, z: 0 });
        emoteStore.play(MY_EMOTE_ID, kind, { greet: true });
        live.sendGreet();
        return;
      }
      emoteStore.play(MY_EMOTE_ID, kind);
      live.sendEmote(kind);
    },
    [emoteStore, greetStore, live, walkStore, playerStart],
  );
  // 카드의 [하이파이브]를 눌렀을 때: 받을 수 있었으면 모두에게 알립니다 (하이파이브 장면은 아래 onHighfive가 띄움)
  const acceptGreet = useCallback(
    (from: string) => {
      const pos = walkStore.getPos() ?? playerStart ?? { x: 0, z: 0 };
      if (!greetStore.accept(from, pos)) return;
      // 꽃잎 메뉴가 열려 있었으면 접습니다 (열린 메뉴의 ✕ 배지가 하이파이브 손과 겹치지 않게)
      setWheelOpen(false);
      live.sendGreetOk(from);
    },
    [greetStore, live, walkStore, playerStart],
  );
  // 하이파이브 완료 카드 (12.2 배너 시안 A안): 요청 카드가 있던 자리에 남색 카드로 "하은님 · 나 / 하이파이브 성공!"
  const [highfiveBanner, setHighfiveBanner] = useState<HighfiveBannerMessage | null>(null);
  const clearHighfiveBanner = useCallback(() => setHighfiveBanner(null), []);
  // 배너에 쓸 이름: 나는 "나"(あなた), 다른 사람은 "○○님"(○○さん)
  const bannerName = useCallback(
    (id: string) => (id === MY_EMOTE_ID ? t.greetMe : t.greetName.replace("{name}", remoteNames[id] ?? "")),
    [t.greetMe, t.greetName, remoteNames],
  );
  // 하이파이브가 맺어지면 (내 것이든 다른 두 사람의 것이든): 두 사람이 함께 하이파이브,
  // 가까이 있으면 둘 사이에 🙌 함께 효과, 그리고 누가 누구랑 했는지 완료 카드
  useEffect(
    () =>
      greetStore.onHighfive(({ from, fromPos, by, byPos }) => {
        emoteStore.play(from, "highfive");
        emoteStore.play(by, "highfive");
        if (Math.hypot(fromPos.x - byPos.x, fromPos.z - byPos.z) <= HIGHFIVE_NEAR) {
          emoteStore.burst((fromPos.x + byPos.x) / 2, (fromPos.z + byPos.z) / 2);
        }
        // 같은 요청에 여럿이 받으면(3명·4명) 새 카드로 바꾸지 않고 지금 카드에 이름을 덧붙입니다
        const request = `${from}-${greetStore.read(from)?.startedAt ?? 0}`;
        setHighfiveBanner((prev) =>
          prev && prev.request === request
            ? { ...prev, names: [...prev.names, bannerName(by)] }
            : { id: (prev?.id ?? 0) + 1, request, names: [bannerName(from), bannerName(by)] },
        );
      }),
    [greetStore, emoteStore, bannerName],
  );
  // 다른 앱을 보다가 돌아왔을 때도 진행 숫자를 다시 읽습니다 (그 사이 친구가 쓴 편지·새 주민을 반영)
  const isRealVillage = realVillage !== undefined;
  useEffect(() => {
    if (!isRealVillage) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshProgress();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [isRealVillage, refreshProgress]);
  // 화면을 보고 있는 동안에는 정해진 간격으로도 진행 숫자를 다시 읽습니다 (11.28 사용자 요청: 새로고침 없이 트리가 바뀌게)
  // 💡 알림 방송(위의 onProgressChanged)이 오면 바로 바뀌지만, 함께 걷기가 꺼져 있거나 연결이 끊긴 때에는 방송이 오지 않습니다.
  //    그때에도 반영되도록 두는 안전망입니다. 숫자가 그대로면 화면은 다시 그려지지 않습니다.
  useEffect(() => {
    if (!isRealVillage) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      // 실시간 통로가 이어져 있으면 느리게(30초), 아니면 자주(10초) 확인합니다
      timer = setTimeout(
        () => {
          if (document.visibilityState === "visible" && navigator.onLine !== false) void refreshProgress();
          schedule();
        },
        live.isConnected() ? PROGRESS_POLL_LIVE_MS : PROGRESS_POLL_MS,
      );
    };
    schedule();
    return () => clearTimeout(timer);
  }, [isRealVillage, refreshProgress, live]);
  // 저장이 거절됐을 때의 안내
  // action: 무엇을 하다 실패했는지 ("save" = 쓰기·고치기, "delete" = 지우기) → 안내 문구가 달라집니다
  const showLetterError = useCallback(
    (reason: LetterError, action: "save" | "delete" = "save") => {
      if (reason === "closed") {
        setLettersClosed(true);
        showToast(t.lettersClosed);
      } else if (reason === "paper_locked") {
        // 사지 않은 유료 편지지로 보내려 함 (다른 기기에서 고른 경우 등. 데이터베이스가 막음)
        showToast(t.letterPaperLocked);
      } else {
        showToast(action === "delete" ? t.letterDeleteFailed : t.letterSaveFailed);
      }
    },
    [showToast, t.lettersClosed, t.letterSaveFailed, t.letterDeleteFailed, t.letterPaperLocked],
  );
  // 저장 요청을 보내는 중인지 (같은 편지가 두 번 보내지지 않게 막습니다)
  const letterBusy = useRef(false);

  // ── 유료 편지지 세트 (12.9) ──
  // paperOwned: 샀는지 / paperBuying: Stripe 결제 화면으로 넘어가는 중
  const [paperOwned, setPaperOwned] = useState(false);
  const [paperBuying, setPaperBuying] = useState(false);
  // 방금 결제하고 돌아왔는지 → 다시 열린 편지 쓰기 창에서 금가루가 한 번 반짝입니다
  const [paperJustUnlocked, setPaperJustUnlocked] = useState(false);
  // 결제하고(또는 취소하고) 돌아온 표시와 "샀는지" 확인 결과를 한 번만 만들어 담아 둡니다
  // 💡 개발 모드의 React는 화면 준비(useEffect)를 일부러 두 번 실행합니다. 그때 주소의 표시를 두 번째에 다시 읽으면
  //    이미 지워져 있어서 "그냥 들어온 사람"이 되고, 확인도 결제 기록보다 먼저 끝나 "안 샀음"이 됩니다 (12.9 실제로 겪음)
  //    → 처음 한 번 읽은 값과 확인 작업(Promise)을 ref에 담아 두고, 몇 번 실행돼도 같은 결과를 씁니다
  const paperReturn = useRef<{ paid: string | null; write: string | null; owned: Promise<boolean> } | null>(null);
  useEffect(() => {
    if (!isRealVillage || !paperSales) return;
    if (!paperReturn.current) {
      const url = new URL(window.location.href);
      const paid = url.searchParams.get("paper_paid");
      const write = url.searchParams.get("write");
      // 돌아온 표시는 한 번만 쓰고 주소에서 지웁니다 (새로고침 때 다시 처리되지 않게)
      if (paid || write) {
        url.searchParams.delete("paper_paid");
        url.searchParams.delete("write");
        window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      }
      // 결제 번호가 있으면 서버에 확인을 부탁해 바로 기록하고, 그 뒤에 산 기록을 읽습니다 (순서대로라 "안 샀음"이 먼저 나오지 않음)
      const owned = paid ? confirmPaperPurchase(paid).then((ok) => ok || hasPaperPack()) : hasPaperPack();
      paperReturn.current = { paid, write, owned };
    }
    const { paid, write, owned } = paperReturn.current;
    let cancelled = false;
    void owned.then((isOwned) => {
      if (cancelled) return;
      setPaperOwned(isOwned);
      if (paid && isOwned) {
        showToast(t.paperUnlocked);
        setPaperJustUnlocked(true);
        // 연출(1.4초)이 끝나면 표시를 내립니다 → 보내고 다시 창을 열어도 또 반짝이지 않습니다
        setTimeout(() => setPaperJustUnlocked(false), 2500);
      }
      // 결제를 마치거나 취소하고 돌아오면 쓰던 편지 창을 다시 엽니다 (쓰던 글·고른 편지지는 임시 저장에서 이어집니다)
      if (write && village.residents.some((r) => r.id === write)) setOverlay({ kind: "write", residentId: write });
    });
    return () => {
      cancelled = true;
    };
    // 처음 들어왔을 때 한 번만 확인합니다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRealVillage, paperSales]);
  // 내가 편지를 보낸 주민 id 목록 → 우체통의 "보냄" 표시에 씁니다
  // 촬영 모드(V02)에서는 창 없이 "보냄" 불만 켤 수 있게 따로 더합니다
  const [shootSent, setShootSent] = useState<string[]>([]);
  const sentTo = useMemo(() => [...sentLetters.map((l) => l.recipientId), ...shootSent], [sentLetters, shootSent]);

  // ───── 트리 장식 바꾸기 (Task 027) ─────
  // 트리 전체 보기에서 장식을 누르면 그 장식의 바꾸기 창을 엽니다 (다른 창이 열려 있으면 무시)
  // 장식을 누르면 바꾸기 창을 엽니다. 바꾸기 창이 이미 열려 있으면 누른 장식으로 넘어갑니다 (다른 창이 열려 있으면 그대로)
  const handleOrnamentPick = useCallback((slot: number) => {
    setOverlay((prev) => (prev === null || prev.kind === "ornament" ? { kind: "ornament", slot } : prev));
    // 다른 장식으로 넘어가면, 앞 장식에서 고르던 것은 버립니다 (그 장식은 원래 모습으로 돌아갑니다)
    setOrnamentDraft((prev) => (prev?.slot === slot ? prev : null));
  }, []);
  const editingOrnament = overlay?.kind === "ornament" ? (treeOrnaments.find((o) => o.slot === overlay.slot) ?? null) : null;
  // 창에서 고르는 중인 모습 (고른 적이 없으면 저장된 모습 그대로)
  const draftDesign =
    editingOrnament && ornamentDraft?.slot === editingOrnament.slot
      ? ornamentDraft.design
      : editingOrnament && { kind: editingOrnament.kind, color: editingOrnament.color, picks: editingOrnament.picks };
  // 트리에 보이는 장식: 고르는 중인 장식은 고르는 모습으로 미리 보여 줍니다
  const shownOrnaments = useMemo(
    () =>
      editingOrnament && ornamentDraft?.slot === editingOrnament.slot
        ? buildTreeOrnaments(decorLevel, { ...ornamentDesigns, [ornamentDraft.slot]: ornamentDraft.design })
        : treeOrnaments,
    [editingOrnament, ornamentDraft, decorLevel, ornamentDesigns, treeOrnaments],
  );
  const handleOrnamentChange = useCallback((slot: number, design: OrnamentDesign) => setOrnamentDraft({ slot, design }), []);
  // 바꾸지 않고 닫기: 고르던 것을 버립니다 (트리의 장식이 원래대로 돌아갑니다)
  const closeOrnament = useCallback(() => {
    setOrnamentDraft(null);
    setOverlay(null);
  }, []);
  // 이 화면에서 방금 열어 본 편지의 "처음 연 시각" (편지 번호 → 시각). 서버가 준 목록 위에 덧씌웁니다
  const [openedHere, setOpenedHere] = useState<Record<string, string>>({});
  const received = useMemo(() => {
    const base = realVillage ? realVillage.receivedLetters : receivedLetters(dummyVillage, locked, options.paper);
    return Object.entries(openedHere).reduce((list, [letterId, at]) => markOpenedInList(list, letterId, at), base);
  }, [realVillage, dummyVillage, locked, openedHere, options.paper]);

  // 받은 편지 줄을 눌렀을 때: 읽기 창을 엽니다. 처음 여는 편지면 개봉 연출을 보여 주고 "열어 봤음"으로 기록합니다
  const handleLetterRead = useCallback(
    (letterId: string) => {
      const letter = received.find((l) => l.id === letterId);
      // 잠긴 편지(내용 없음)는 열 수 없습니다
      if (!letter || letter.content === null) return;
      // ⚠️ 처음 여는지는 "지금" 한 번만 정합니다. 바로 아래에서 읽음으로 바꾸기 때문에,
      //    나중에 다시 계산하면 false가 되어 연출이 중간에 끊깁니다
      const firstOpen = isUnread(letter);
      if (firstOpen) {
        setOpenedHere((prev) => ({ ...prev, [letterId]: new Date().toISOString() }));
        // 진짜 마을이면 데이터베이스에도 적습니다. 결과를 기다리지 않고, 실패해도 편지는 그대로 읽습니다
        if (realVillage) void markLetterOpened(letterId);
      }
      setOverlay({ kind: "read", letterId, firstOpen });
    },
    [received, realVillage],
  );
  // 지금 읽기 창에 떠 있는 편지 (없으면 undefined)
  const readingLetter = overlay?.kind === "read" ? received.find((l) => l.id === overlay.letterId) : undefined;

  // 편지함 열기. 12.25 0시를 넘겼는데 이 화면이 아직 "잠김"으로 알고 있으면(자정 전에 열어 둔 화면),
  // 화면을 한 번 새로 불러와 서버에서 편지를 받아 옵니다.
  // 💡 잠금을 푸는 것은 서버(데이터베이스)입니다. 휴대폰 시계를 앞당겨도 편지는 내려오지 않습니다.
  //    그런 경우 새로고침이 되풀이되지 않게, 이 탭에서 한 번만 합니다.
  const openLetterbox = useCallback(() => {
    if (realVillage && locked && !isLetterLocked(new Date()) && readSession(UNLOCK_RELOAD_KEY) === null) {
      writeSession(UNLOCK_RELOAD_KEY, "1");
      // 표시가 실제로 남았을 때만 새로 부릅니다 (저장이 막힌 브라우저에서 새로고침이 끝없이 되풀이되지 않게)
      if (readSession(UNLOCK_RELOAD_KEY) === "1") {
        window.location.reload();
        return;
      }
    }
    setOverlay({ kind: "letterbox" });
  }, [realVillage, locked]);

  // ───── 커플 마을 질문지 (Task 018) ─────
  const couple = village.couple;
  const partner = village.kind === "couple" ? village.residents.find((r) => !r.isMe) : undefined;
  // 내 답. 저장할 때마다 화면에서 바로 바꿉니다 (연습용 마을은 이 화면에서만 기억, 새로고침하면 처음으로)
  const [myAnswers, setMyAnswers] = useState<AnswerMap>(() => couple?.myAnswers ?? {});
  // 상대의 답: 12.25 이후에만. 연습용 마을은 ?unlock=1일 때 정해 둔 샘플 답을 씁니다
  const partnerAnswers = couple ? (realVillage ? couple.partnerAnswers : locked ? null : DEMO_PARTNER_ANSWERS) : null;
  const answerBusy = useRef(false);
  const handleAnswerSave = async (questionNo: number, content: string): Promise<boolean> => {
    const isNew = myAnswers[questionNo] === undefined;
    const apply = () => setMyAnswers((prev) => ({ ...prev, [questionNo]: content }));
    // 답을 봉투에 담은 뒤: 다음 질문으로 넘어가지 않고 창을 닫습니다 (12.1 사용자 요청: 한 번에 몰아서 하지 않도록)
    const sealed = () => {
      setOverlay(null);
      showToast(t.coupleSealed.replace("{name}", partner?.name ?? ""));
    };
    // 연습용 마을: 저장하지 않고 화면에서만. 새 답이면 진행 숫자도 하나 올립니다
    if (!realVillage || !me) {
      apply();
      if (isNew) setDoneCount((d) => d + 1);
      sealed();
      return true;
    }
    if (answerBusy.current) return false;
    answerBusy.current = true;
    try {
      const result = await saveAnswer({ villageId: village.id, authorId: me.id, questionNo, content, existing: !isNew });
      if (result.ok) {
        apply();
        sealed();
        void refreshProgress();
        // 새 답이면 한 개수가 늘었으므로, 접속해 있는 상대 화면의 트리도 바로 바뀌게 알립니다
        if (isNew) live.announceProgress();
        return true;
      }
      if (result.reason === "closed") {
        setLettersClosed(true);
        setOverlay(null);
        showToast(t.lettersClosed);
      } else {
        showToast(t.coupleSaveFailed);
      }
      return false;
    } finally {
      answerBusy.current = false;
    }
  };

  // 말풍선 버튼을 눌렀을 때: 내 우체통이면 편지함, 친구 우체통이면 그 친구에게 편지 쓰기
  // 커플 마을의 상대 우체통이면 질문지(12.25 전) 또는 둘의 답 보기(12.25 이후)
  // (openLetterbox를 쓰기 때문에 그 아래에 둡니다)
  const openMailbox = useCallback(
    (residentId: string) => {
      const resident = village.residents.find((r) => r.id === residentId);
      if (!resident) return;
      if (resident.isMe) openLetterbox();
      else if (village.kind === "couple" && village.couple) setOverlay({ kind: locked ? "couple" : "coupleResults" });
      else setOverlay({ kind: "write", residentId });
    },
    [village.residents, village.kind, village.couple, openLetterbox, locked],
  );

  // 편지함의 보낸 편지 줄: 받는 사람 이름을 붙이고, 이 마을에 없는 사람의 편지는 뺍니다
  const sentRows: SentLetterRow[] = sentLetters.flatMap((l) => {
    const recipient = village.residents.find((r) => r.id === l.recipientId);
    return recipient
      ? [{ recipientId: l.recipientId, recipientName: recipient.name, content: l.content, paper: l.paper, edited: l.editedAt !== null }]
      : [];
  });

  // 커플 마을 편지함: 질문지 답도 편지로 칩니다 (12.4 사용자 요청)
  // 답 한 줄 = 질문 문구 + 답 미리보기. 🎲 답은 "내 선택 · 예상"을 선택지 글자로 풀어서 보여 줍니다
  const toAnswerRows = (answers: AnswerMap): AnswerRow[] =>
    couple
      ? couple.questions.flatMap((no, step) => {
          const content = answers[no];
          const text = t.coupleQuestions[no - 1];
          if (content === undefined || !text) return [];
          const choice = questionOf(no)?.type === "choice" ? parseChoice(content) : null;
          const preview = choice
            ? t.coupleAnswerChoicePreview.replace("{me}", text[choice.me] ?? "").replace("{guess}", text[choice.guess] ?? "")
            : letterPreview(content);
          return [{ step, question: text.q, preview }];
        })
      : [];
  const coupleLetterbox: CoupleLetterbox | undefined =
    couple && partner
      ? {
          partnerName: partner.name,
          sentAnswers: toAnswerRows(myAnswers),
          lockedAnswerCount: partnerAnswerCount({
            doneCount,
            myAnswerCount: answeredCount(couple.questions, myAnswers),
            mySentLetter: sentTo.includes(partner.id),
            receivedLetterCount: received.length,
            questionCount: couple.questions.length,
          }),
          receivedAnswers: partnerAnswers ? toAnswerRows(partnerAnswers) : [],
          onEditAnswer: (step) => setOverlay({ kind: "couple", editStep: step }),
          onOpenAnswers: () => setOverlay({ kind: "coupleResults" }),
        }
      : undefined;

  // ── 캐릭터 꾸미기 값 (마을마다 따로 저장, D-05) ──
  // 진짜 마을: 데이터베이스의 내 주민 줄에 저장된 값 (아직 꾸민 적이 없으면 기본 모양)
  // 연습용 마을: 이 브라우저에 저장된 값
  const [characterParts, setCharacterParts] = useState<CharacterParts>(() =>
    clip ? clip.parts : village.isDemo ? loadCharacterParts(id) : (me?.characterParts ?? DEFAULT_PARTS),
  );
  // 개발용 ?pet=dog: 3D 화면의 내 캐릭터에게만 펫을 붙입니다 (저장하는 꾸미기 값은 그대로, 12.10)
  // 꾸미기 중이면 고르는 중인 모습을 입힙니다 (확인을 누르기 전까지 저장도, 다른 주민에게 보내지도 않음)
  const dressing = overlay?.kind === "customize";
  const shownParts = overlay?.kind === "customize" ? (overlay.draft ?? characterParts) : characterParts;
  const previewParts = overlay?.kind === "customize" ? overlay.preview : undefined;
  const scenePlayerParts = useMemo(() => {
    const parts = previewParts ?? shownParts;
    return isPetKey(options.pet) ? { ...parts, pet: options.pet } : parts;
  }, [previewParts, shownParts, options.pet]);
  const changeDressDraft = useCallback(
    (draft: CharacterParts) => setOverlay((prev) => (prev?.kind === "customize" ? { ...prev, draft } : prev)),
    [],
  );
  const changeDressPreview = useCallback(
    (preview: CharacterParts | null) =>
      setOverlay((prev) => (prev?.kind === "customize" ? { ...prev, preview: preview ?? undefined } : prev)),
    [],
  );
  const handlePartsConfirm = async (parts: CharacterParts) => {
    // 화면은 먼저 바꾸고(기다리지 않게), 저장 결과는 뒤에 알려 줍니다
    setCharacterParts(parts);
    closeOverlay();
    if (village.isDemo || !me) {
      saveCharacterParts(id, parts);
      showToast(t.customizeSaved);
      return;
    }
    const ok = await saveResidentParts(village.id, me.id, parts);
    showToast(ok ? t.customizeSaved : t.saveFailed);
  };

  const handleNicknameConfirm = async (nickname: string) => {
    // 이름이 그대로면 저장하지 않고 넘어갑니다
    if (me && !village.isDemo && nickname !== me.name) {
      const ok = await saveResidentNickname(village.id, me.id, nickname);
      if (!ok) {
        // 실패하면 창을 닫지 않습니다 (입력한 이름이 남아 있어 다시 누를 수 있게)
        showToast(t.saveFailed);
        return;
      }
      showToast(t.nicknameSaved);
      // 서버에서 마을을 다시 읽어 화면의 내 이름을 새 닉네임으로 바꿉니다
      router.refresh();
    }
    closeOverlay();
  };

  // 마을 이름 바꾸기 (Task 032): 저장하고, 접속 중인 다른 주민에게도 알립니다
  const handleVillageNameConfirm = async (name: string) => {
    // 이름이 그대로면 저장하지 않고 닫습니다
    if (village.isDemo || name === villageName) {
      closeOverlay();
      return;
    }
    const result = await renameVillage(village.id, name);
    if (!result.ok) {
      // 실패하면 창을 닫지 않습니다 (입력한 이름이 남아 있어 다시 누를 수 있게)
      showToast(result.reason === "notResident" ? t.notResidentNotice : t.saveFailed);
      return;
    }
    setRenamed({ from: village.name, to: result.name });
    showToast(t.villageRenamed);
    // 같은 마을에 접속한 사람들에게 "다시 읽어 보세요"라고 알립니다 → 그 화면은 진행 숫자와 함께 새 이름을 읽고 안내를 띄웁니다
    // (접속하지 않은 주민은 다음에 들어올 때 새 이름을 봅니다)
    live.announceProgress();
    closeOverlay();
  };

  // 마을 삭제 (12.4: 마을 목록에서). 확인 창에서 "삭제하기"를 누르면 불립니다
  //  - 지금 있는 마을을 지웠으면 → 첫 화면으로 "새로 열기" → 남은 내 마을(없으면 마을 만들기)로 자동으로 이동
  //  - 다른 마을을 지웠으면 → 목록에서 그 카드만 빼고 마을 목록 창으로 돌아갑니다
  const handleDeleteVillage = async (targetId: string) => {
    if (village.isDemo) return;
    const result = await deleteVillage(targetId);
    if (!result.ok) {
      showToast(result.reason === "notResident" ? t.notResidentNotice : t.villageDeleteFailed);
      return;
    }
    if (targetId === village.id) {
      // 일부러 router.push가 아닌 "새로 열기"를 씁니다 (지운 마을의 화면 기억을 비우기 위해)
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
      return;
    }
    setVillageList((prev) => ({ ...prev, rows: prev.rows?.filter((row) => row.id !== targetId) ?? null }));
    showToast(t.villageDeleted);
    setOverlay({ kind: "villages" });
  };

  // 계정 삭제 (12.5). 확인 창에서 "계정 삭제하기"를 누르면 불립니다
  //  성공하면 첫 화면을 "새로 열기" → 로그인이 풀려 있으므로 로그인 화면이 나옵니다
  const handleDeleteAccount = async () => {
    if (village.isDemo) return;
    const result = await deleteAccountAction().catch(() => ({ ok: false as const, reason: "failed" as const }));
    if (!result.ok) {
      showToast(t.accountDeleteFailed);
      return;
    }
    // 일부러 router.push가 아닌 "새로 열기"를 씁니다 (지운 계정의 화면 기억을 비우기 위해)
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  };

  const writeTarget = overlay?.kind === "write" ? village.residents.find((r) => r.id === overlay.residentId) : undefined;
  // 그 친구에게 이미 보낸 편지가 있으면 "고치기" 모드가 됩니다
  const writeExisting = writeTarget ? sentLetters.find((l) => l.recipientId === writeTarget.id) : undefined;
  // 편지 쓰기 창의 처음 상태: 고치기면 보낸 글·편지지, 새 편지면 빈 글·기본 편지지
  const writeInitial: LetterDraft = {
    content: writeExisting?.content ?? "",
    paper: writeExisting?.paper ?? DEFAULT_PAPER,
  };
  // 그 친구에게 쓰다 만 글 (편지 쓰기 창은 열릴 때의 값만 씁니다)
  const writeDraft = writeTarget ? loadDraft(id, writeTarget.id) : null;
  // 쓰는 동안 글이 바뀔 때마다 임시 저장 (저장할 것이 없으면 지움)
  // 「200円で解放」: 쓰던 글·고른 편지지를 임시 저장한 뒤 Stripe 결제 화면으로 갑니다 (12.9)
  const handlePaperBuy = async (content: string, paper: PaperKey) => {
    if (!writeTarget || paperBuying) return;
    // 글이 비어 있어도 고른 편지지를 기억해 두어, 돌아왔을 때 그 편지지로 이어 쓰게 합니다
    saveDraft(id, writeTarget.id, { content, paper });
    setPaperBuying(true);
    const result = await startPaperCheckout({ villageId: id, recipientId: writeTarget.id, locale });
    if ("url" in result) {
      window.location.assign(result.url);
      return; // 페이지를 떠나므로 buying 상태를 그대로 둡니다 (버튼 두 번 누르기 방지)
    }
    setPaperBuying(false);
    if ("owned" in result) {
      setPaperOwned(true);
      showToast(t.paperUnlocked);
    } else {
      showToast(t.paperBuyFailed);
    }
  };
  // 홍보 협업 쿠폰 코드 (12.11): 맞으면 결제했을 때처럼 바로 열고 금가루를 한 번 반짝입니다 (화면 이동 없음 → 쓰던 글 그대로)
  const handlePromoRedeem = async (code: string): Promise<PromoResult> => {
    const result = await redeemPromoCode(code);
    if (result === "ok" || result === "already_owned") {
      setPaperOwned(true);
      showToast(t.paperUnlocked);
      setPaperJustUnlocked(true);
      setTimeout(() => setPaperJustUnlocked(false), 2500);
    }
    return result;
  };
  const handleDraftChange = (draft: LetterDraft | null) => {
    if (writeTarget) saveDraft(id, writeTarget.id, draft);
  };
  // 편지를 보냄(또는 고침): 저장하고, 목록에 넣고, 임시 글을 지우고, 창을 닫습니다
  const handleLetterSubmit = async (content: string, paper: LetterDraft["paper"]) => {
    if (!writeTarget) return;
    const done = (next: SentLetter[]) => {
      updateSentLetters(next);
      saveDraft(id, writeTarget.id, null);
      setOverlay(null);
      showToast(writeExisting ? t.letterEdited : t.letterSent);
    };

    // 연습용 마을: 이 브라우저에만 저장 (연습용 커플 마을은 새 편지면 진행 숫자도 하나 올립니다)
    if (!realVillage || !me) {
      // 개발용 ?bubble=send&lag=300(&old=1): 서버를 기다리는 시간을 흉내 내 말풍선이 뜨는 속도를 봅니다
      const simulate = options.bubbleAfterSend && !writeExisting;
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      const lag = options.bubbleLag ?? 0;
      if (simulate) await wait(lag); // ① 편지 저장을 기다리는 시간
      if (village.kind === "couple" && !writeExisting) setDoneCount((d) => d + 1);
      done(upsertLetter(sentLetters, writeTarget.id, content, paper, new Date()));
      if (simulate) {
        if (options.bubbleOld) await wait(lag); // ② A안 전: "내가 만든 마을이 있나?"를 이때 묻던 시간
        setNewVillageAsk("show");
      }
      return;
    }

    // 진짜 마을: 데이터베이스에 저장
    if (letterBusy.current) return;
    letterBusy.current = true;
    try {
      const result = writeExisting?.id
        ? await editLetter(writeExisting.id, content, paper)
        : await sendLetter({ villageId: village.id, senderId: me.id, recipientId: writeTarget.id, content, paper });
      if (result.ok) {
        done(putSentLetter(sentLetters, result.letter));
        void refreshProgress();
        // 새 편지면 편지 수가 늘었으므로, 접속해 있는 다른 주민에게 알려 그 화면의 트리도 바로 바뀌게 합니다 (고치기는 수가 그대로라 알리지 않음)
        if (!writeExisting?.id) live.announceProgress();
        // 이 마을에서 보낸 첫 편지면 「다른 친구와도 마을 만들기」 말풍선을 띄울지 확인합니다 (12.8)
        if (!writeExisting?.id && sentLetters.length === 0) void maybeAskNewVillage(me.id);
        return;
      }
      // 실패: 쓰던 글은 임시 저장에 남아 있으므로 창만 닫고 이유를 알려 줍니다
      setOverlay(null);
      if (result.reason === "duplicate" || result.reason === "not_found") {
        // 다른 기기에서 먼저 보냈거나 지운 경우: 목록을 데이터베이스와 다시 맞춥니다
        const fresh = await fetchSentLetters(village.id, me.id);
        if (fresh) updateSentLetters(fresh);
        void refreshProgress();
        showToast(result.reason === "duplicate" ? t.letterAlreadySent : t.letterSaveFailed);
      } else if (result.reason === "questions_first" && couple) {
        // 커플 마을: 질문지를 다 답하기 전에는 편지를 쓸 수 없습니다 (데이터베이스가 막음. 다른 기기와 어긋난 경우 등)
        const remaining = couple.questions.length - answeredCount(couple.questions, myAnswers);
        showToast(t.coupleLetterLocked.replace("{n}", String(Math.max(1, remaining))));
      } else {
        showLetterError(result.reason);
      }
    } finally {
      letterBusy.current = false;
    }
  };
  // 보낸 편지를 지움 (편지함에서 "정말 지울까요?"에 답한 뒤)
  const handleLetterDelete = async (recipientId: string) => {
    const target = sentLetters.find((l) => l.recipientId === recipientId);
    if (!target) return;
    if (!realVillage || !target.id) {
      if (!realVillage && village.kind === "couple") setDoneCount((d) => Math.max(0, d - 1));
      updateSentLetters(removeLetter(sentLetters, recipientId));
      showToast(t.letterDeleted);
      return;
    }
    if (letterBusy.current) return;
    letterBusy.current = true;
    try {
      const result = await deleteLetter(target.id);
      // not_found: 이미 지워진 편지 → 화면에서도 빼면 됩니다
      if (result.ok || result.reason === "not_found") {
        updateSentLetters(removeLetter(sentLetters, recipientId));
        void refreshProgress();
        live.announceProgress();
        showToast(t.letterDeleted);
      } else {
        showLetterError(result.reason, "delete");
      }
    } finally {
      letterBusy.current = false;
    }
  };
  // 장식 바꾸기: 화면을 먼저 바꾸고(기다림 없이 바로 보이게) 저장한 뒤, 접속해 있는 다른 주민의 트리도 바뀌게 알립니다
  const handleOrnamentSave = async (slot: number, design: OrnamentDesign) => {
    setOrnamentDesigns((prev) => ({ ...prev, [slot]: design }));
    setOrnamentDraft(null);
    setOverlay(null);
    // 연습용 마을: 저장하지 않고 이 화면에서만 바뀝니다
    if (!realVillage) {
      showToast(t.ornamentEdited);
      return;
    }
    const ok = await saveDesign(village.id, slot, design);
    if (ok) {
      live.announceProgress();
      showToast(t.ornamentEdited);
    } else {
      // 저장하지 못했으면 데이터베이스의 값으로 되돌립니다
      showToast(t.ornamentFailed);
      void refreshProgress();
    }
  };
  // 편지 쓰기 창을 그냥 닫음: 쓰던 글이 임시 저장돼 있으면 알려 줍니다 (글이 사라지지 않았다는 안심)
  const closeWrite = () => {
    if (writeTarget && loadDraft(id, writeTarget.id)) showToast(t.letterDraftSaved);
    setOverlay(null);
    // 금가루 연출은 결제 직후 한 번만 (다음에 창을 열 때는 반짝이지 않음)
    setPaperJustUnlocked(false);
  };
  const overlayOpen = overlay !== null;
  // 감정표현을 쓸 수 있는 때: 3D가 다 뜬 뒤, 다른 창이 없고 걷는 화면일 때 (트리 전체 보기에서는 내 캐릭터가 작아서 뺌)
  const emoteReady = entered && !overlayOpen && !isTreeView && (!clip || clip.hud === true);
  // 쓸 수 없게 되면(창이 열리거나 트리 전체 보기) 꽃잎 메뉴를 접습니다 (그리는 도중에 맞추는 방식)
  const [seenEmoteReady, setSeenEmoteReady] = useState(emoteReady);
  if (emoteReady !== seenEmoteReady) {
    setSeenEmoteReady(emoteReady);
    if (!emoteReady) setWheelOpen(false);
  }


  // 말풍선 버튼 글자. 창이 열려 있거나 트리 전체 보기 중이면 숨깁니다
  const nearResident = nearMailbox ? village.residents.find((r) => r.id === nearMailbox) : undefined;
  // 초대받은 사람의 첫 편지 뒤 내 캐릭터 머리 위 말풍선 (12.8 C안). 다른 창이 열렸거나 트리 전체 보기 중에는 숨깁니다
  const showPlayerBubble = (!clip || clip.hud === true) && newVillageAsk === "show" && !overlayOpen && !isTreeView;
  const promptLabel =
    // 내 말풍선이 떠 있는 동안에는 우체통 말풍선을 숨깁니다 (편지를 막 보내 우체통 옆에 서 있으므로 겹침)
    nearResident && !overlayOpen && !isTreeView && !showPlayerBubble
      ? nearResident.isMe
        ? t.openLetterboxPrompt
        : couple
          ? locked
            ? // 💡 "질문지 3/10": 질문 9개 + 마지막 편지 1장 중 내가 끝낸 수 (12.1 사용자 요청)
              t.coupleMailboxPrompt
                .replace("{done}", String(answeredCount(couple.questions, myAnswers) + (sentTo.includes(nearResident.id) ? 1 : 0)))
                .replace("{total}", String(couple.questions.length + 1))
            : t.coupleResultsTitle
          : t.writeLetterTitle.replace("{name}", nearResident.name)
      : null;
  const promptSent = nearResident && !nearResident.isMe && sentTo.includes(nearResident.id);

  // ── 촬영 모드(?shoot=)에서만: 감독이 화면 상태를 바꿀 때 쓰는 일들과, 3D에 끼울 촬영용 카메라 ──
  // 감독이 올리라고 한 내 집 단계 (홍보 샷 U1·U2). 편지가 와서 진행 숫자를 다시 읽었을 때와 같은 applyGuestLevels로 반영합니다
  const [shootRaise, setShootRaise] = useState<number | null>(null);
  useEffect(() => {
    if (shootRaise === null || !me) return;
    applyGuestLevels({ ...shownGuestLevels.current, [me.id]: shootRaise });
  }, [shootRaise, me, applyGuestLevels]);
  const shootActions = useMemo<ShootActions | null>(
    () =>
      clip
        ? {
            setLevel: setDevLevel,
            // 하늘은 저장하지 않고 화면에서만 바꿉니다
            setSky,
            walkTo: (p) => walkStore.set(p),
            walkToMailbox: (i) => {
              const resident = village.residents[i];
              if (resident) handleMailboxSelect(resident.id);
            },
            openWrite: (i) => {
              const resident = village.residents[i];
              if (resident) setOverlay({ kind: "write", residentId: resident.id });
            },
            openCustomize: () => setOverlay({ kind: "customize" }),
            flyLetter: (i) => {
              const m = slots[i]?.mailbox;
              if (m) shootState.fly = { from: [m.x, 1.4, m.z], at: shootTime() };
            },
            dropLetter: (i) => {
              const m = slots[i]?.mailbox;
              if (!m) return;
              // 우체통 입구는 광장 가운데(트리) 쪽을 봅니다
              const len = Math.hypot(m.x, m.z) || 1;
              shootState.drop = { mailbox: [m.x, 0, m.z], toward: [-m.x / len, -m.z / len], at: shootTime() };
            },
            postLetter: (i) => {
              const m = slots[i]?.mailbox;
              if (!m) return;
              // 우체통 앞면(편지 구멍)은 광장 가운데(트리) 쪽을 봅니다
              const len = Math.hypot(m.x, m.z) || 1;
              const slot = postSlot(village.kind === "couple");
              shootState.post = {
                mailbox: [m.x, 0, m.z],
                facing: [-m.x / len, -m.z / len],
                slotY: slot.y,
                slotFront: slot.front,
                at: shootTime(),
              };
            },
            markSent: (i) => {
              const resident = village.residents[i];
              if (resident) setShootSent((prev) => (prev.includes(resident.id) ? prev : [...prev, resident.id]));
            },
            // 편지가 도착해 진행 숫자를 다시 읽었을 때와 같은 길로 올립니다 (배너 + "Lv.n!" 폭죽). 실제 반영은 아래 효과가 합니다
            raiseHouse: (lv) => setShootRaise(lv),
            showHouseRevisit: () => {
              setRevisit({ kind: "house", to: myGuestLevel });
            },
            acceptGreet: (i) => {
              const spot = clip.ghostSpots?.[i];
              if (spot) greetStore.receiveAccept(ghostId(i), MY_EMOTE_ID, spot.to);
            },
            setResidents: (n) => setShootResidents(Math.max(1, Math.min(SHOOT_RESIDENTS, Math.round(n)))),
            // 정원 창을 건너뛰고 초대 창을 바로 엽니다
            openInvite: () => setOverlay({ kind: "invite" }),
            pickOrnament: handleOrnamentPick,
          }
        : null,
    [clip, walkStore, village.residents, village.kind, handleMailboxSelect, slots, myGuestLevel, greetStore, handleOrnamentPick],
  );
  const trailerScene = useMemo(
    () => (clip ? {
            camera: <TrailerCamera clip={clip} />,
            extra: (
              <>
                <FlyingLetter />
                <LetterDrop />
                <LetterPost />
                <PhotoProps />
              </>
            ),
          } : undefined),
    [clip],
  );
  // 촬영 모드에서는 화면 위 버튼·안내를 모두 숨기고 3D만 보입니다 (서비스 화면을 찍는 클립(hud: true)만 그대로 보임)
  const showHud = !clip || clip.hud === true;

  return (
    // h-dvh: 휴대폰 주소창을 뺀 실제 화면 높이
    <LocaleContext.Provider value={locale}>
    <main
      className="relative h-dvh w-full overflow-hidden"
      style={{ backgroundColor: SKY_THEMES[sky].sky }}
    >
      <div className="absolute inset-0">
        <VillageScene
          storyCaptureRef={storyCaptureRef}
          residents={village.residents}
          guestLevels={guestLevels}
          slots={slots}
          villageRadius={villageRadius}
          nameTags={nameTags}
          sentTo={sentTo}
          couple={village.kind === "couple"}
          onMailboxSelect={handleMailboxSelect}
          mailboxSpots={mailboxSpots}
          onNearMailboxChange={setNearMailbox}
          playerBubble={showPlayerBubble}
          level={decorLevel}
          ornaments={shownOrnaments}
          // 걷는 화면에서도, 트리 전체 보기에서도 장식을 누르면 바꾸기 창이 열립니다
          onOrnamentPick={handleOrnamentPick}
          walkStore={walkStore}
          remoteStore={remoteStore}
          emoteStore={emoteStore}
          characterScreen={characterScreen}
          playerParts={scenePlayerParts}
          remoteParts={remoteParts}
          playerStart={playerStart}
          // 편지 쓰기 큰 창(화면의 93%)이 열려 있는 동안에는 뒤의 3D를 멈춥니다
          paused={overlay?.kind === "write" && locked}
          treeView={isTreeView}
          dressView={dressing}
          christmas={phase === "christmas"}
          sky={sky}
          onGroundPointerDown={handleGroundPointerDown}
          trailer={trailerScene}
        />
      </div>

      {/* 이름표 글자 상자들 (3D 위에 겹침). 촬영 모드에서는 클립이 끄라고 하면 숨깁니다 */}
      {(!clip || clip.nameTags !== false) && (
        // 꾸미기 중에는 지우지 않고 투명하게만 숨깁니다 (DRESS_HIDE 설명 참고)
        // 💡 visibility로 숨기면 안 됩니다: 이름표가 매 장면 스스로 visibility를 "visible"로 바꿔서 다시 보여 버립니다
        <div className={"pointer-events-none absolute inset-0 z-10 " + DRESS_FADE} style={dressing ? DRESS_HIDE : undefined} inert={dressing}>
          {/* 내 이름표는 편지 진행률 버튼 (촬영 모드·잠금 후에는 보통 이름표) */}
          <NameTagLayer tags={tagsWithProgress} onlineStore={onlineStore} onSelectMine={locked && !clip ? openStoryShareFromTag : undefined} />
          {/* 함께 걷는 다른 주민의 머리 위 이름표 */}
          <RemoteNameTagLayer store={remoteStore} names={remoteNames} />
        </div>
      )}

      {/* 감정표현 효과 (나와 다른 주민의 머리 주변에 터지는 겨울 만화 기호) */}
      {(!clip || clip.hud) && <EmoteEffectLayer store={emoteStore} remoteStore={remoteStore} />}

      {/* 우체통 가까이 가면 뜨는 "편지 쓰기" 말풍선 버튼 (촬영 모드에서는 클립이 보이라고 할 때만) */}
      {(!clip || clip.prompt) && (
        <MailboxPromptLayer
          label={promptLabel}
          sentLabel={promptSent ? t.mailboxSent : undefined}
          onPress={() => nearMailbox && openMailbox(nearMailbox)}
        />
      )}

      {/* 초대받은 사람의 첫 편지 뒤 「他の友達とも村を作ってみる？」 말풍선. 버튼을 누를 때까지 캐릭터를 따라다닙니다 */}
      {showPlayerBubble && (
        <PlayerBubbleLayer
          text={t.newVillagePrompt}
          ctaLabel={t.newVillagePromptCta}
          laterLabel={t.howToLater}
          onCreate={createFromPrompt}
          onLater={laterFromPrompt}
        />
      )}

      {/* 촬영 모드: 정해진 시각에 사건을 일으키는 감독 + 탭 표시 */}
      {clip && shootActions && <ShootDirector clip={clip} lang={shootLang} actions={shootActions} loading={active} />}

      {/* 처음 들어올 때: 모델을 다 받을 때까지 화면을 덮는 로딩 화면 (한 번 걷히면 다시 덮지 않음) */}
      {showHud && <LoadingCover label={t.villageLoading} sky={sky} onGone={markEntered} />}

      {/* 그 뒤에 모델을 더 받는 동안(장식 단계가 올라 새 모델이 필요할 때) 보이는 작은 안내 문구 */}
      {showHud && active && (
        <p
          role="status"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-sm"
          style={{ color: UI_COLORS.navy }}
        >
          {t.villageLoading}
        </p>
      )}

      {/* HUD: 화면 전체를 덮지만 pointer-events-none이라 빈 곳을 눌러도 3D(걷기)로 전달됩니다 (촬영 모드에서는 숨김) */}
      {/* 꾸미기 중에는 이름표처럼 지우지 않고 투명하게만 숨깁니다 (DRESS_HIDE) */}
      {showHud && (
      <div
        className={"pointer-events-none absolute inset-0 z-20 flex flex-col justify-between " + DRESS_FADE}
        style={dressing ? DRESS_HIDE : undefined}
        inert={dressing}
      >
        <div className="flex flex-col gap-2">
          {/* 촬영 모드의 hideTopBar 클립(사용법 영상 1편)은 위쪽 막대를 빼서, 그 자리에 영상 글자를 얹습니다 */}
          {!clip?.hideTopBar && <TopBar
            villageName={villageName}
            ddayText={
              phase === "before" ? countText(t.ddayLabel, dday.days) : phase === "christmas" ? t.merryChristmas : ""
            }
            ddayCaption={phase === "before" ? t.untilChristmas : undefined}
            percent={percent}
            progressAria={t.progressAria}
            stamps={decorLevel}
            stampLabel={t.gaugeStampCount.replace("{n}", String(decorLevel))}
            onOpenGauge={toggleGauge}
            night={SKY_THEMES[sky].lightText}
          />}
          {/* ?dev면 단계 슬라이더 (초대 카드는 없앴습니다 → 초대는 메뉴에서, 아래 메뉴 버튼 위의 말풍선이 알려 줍니다) */}
          <div className="flex flex-col gap-2 px-4">
            {options.dev && (
              <DevLevelBar level={decorLevel} max={MAX_DECOR_LEVEL} label={t.devLevel} names={t.decorNames} onChange={setDevLevel} />
            )}
            {/* 개발용(?dev): 내 집 단계를 한 단계씩 올려 실시간 업그레이드 연출을 확인합니다 (안 B)
                💡 화면 위 HUD 전체가 클릭을 통과(pointer-events-none)시키므로, 버튼은 pointer-events-auto로 다시 눌리게 해야 합니다 */}
            {options.dev && me && (
              <button
                type="button"
                onClick={() => applyGuestLevels({ ...guestLevels, [me.id]: (myGuestLevel + 1) % (MAX_GUEST_LEVEL + 1) })}
                className="pointer-events-auto self-start rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold shadow"
              >
                🏠 Lv.{myGuestLevel} → {(myGuestLevel + 1) % (MAX_GUEST_LEVEL + 1)}
              </button>
            )}
            {/* 다시 들어왔을 때의 배너: 처음 로딩 화면이 걷히고, 다른 창(첫 방문 안내 등)이 닫혀 있을 때만 보입니다 */}
            {revisit && entered && !overlayOpen && (
              <RevisitBanner
                icon={revisit.kind === "unlock" ? "letter" : revisit.kind === "house" ? "house" : "ornament"}
                text={
                  revisit.kind === "unlock"
                    ? t.revisitUnlock
                    : revisit.kind === "house"
                      ? HOUSE_UP_TEXT[locale][revisit.live ? "live" : "away"]
                      : t.revisitOrnament
                }
                detail={
                  revisit.kind === "house"
                    ? // 예: "Lv.2 전구가 반짝이는 집"
                      `Lv.${revisit.to} ${t.guestLevelNames[revisit.to] ?? ""}`.trim()
                    : revisit.kind === "ornament"
                    ? // 가장 새 단계의 장식 이름. 여러 단계가 올랐으면 "외 n단계"를 붙입니다
                      [
                        t.decorNames[revisit.to - 1] ?? "",
                        revisit.to - revisit.from > 1 ? t.revisitOrnamentMore.replace("{n}", String(revisit.to - revisit.from - 1)) : "",
                      ]
                        .filter(Boolean)
                        .join(" ")
                    : undefined
                }
                closeLabel={t.close}
                onOpen={() => {
                  // 장식 배너 → 진행률 게이지 창 / 편지 배너 → 편지함 / 내 집 배너 → 내 집 업그레이드 창
                  setOverlay({ kind: revisit.kind === "unlock" ? "letterbox" : revisit.kind === "house" ? "storyShare" : "gauge" });
                  setRevisit(null);
                }}
                onClose={closeRevisit}
              />
            )}
            {/* 단계가 올라간 순간: 작은 폭죽과 함께 뜨는 "몇 % 달성" 글자 (말풍선 바탕 없음, 11.29 미팅 #22) */}
            <LevelUpEffect
              data={
                decorUp && {
                  id: decorUp.id,
                  title: t.decorLevelUpTitle.replace("{n}", String(decorUp.level * 10)),
                  // 트리 장식이 달리는 단계(20·40·60%)는 "장식이 추가되었습니다.", 나머지는 "새 장식 + 이름" (11.30 사용자 요청)
                  ...(ORNAMENT_LEVELS.includes(decorUp.level)
                    ? { label: t.decorOrnamentAdded, names: "" }
                    : { label: t.decorNewLabel, names: t.decorNames[decorUp.level - 1] ?? "" }),
                }
              }
              onDone={clearLevelUp}
            />
            {/* 내 집 레벨이 오른 순간: 같은 작은 폭죽 + "Lv.n!" + 집 이름 (트리 단계가 동시에 오르면 그쪽을 먼저) */}
            {/* 💡 촬영 클립이 levelUpDrop을 주면 그만큼 아래로 내려서 보여 줍니다 (티저 2, 12.7) */}
            {!decorUp && (
              <div style={clip?.levelUpDrop ? { marginTop: clip.levelUpDrop } : undefined}>
                <LevelUpEffect
                  data={houseUp && { id: houseUp.id, title: `Lv.${houseUp.level}!`, label: "", names: t.guestLevelNames[houseUp.level] ?? "" }}
                  onDone={clearHouseUp}
                />
              </div>
            )}
            {/* 개발용: ?fps=1 이면 초당 장면 수 표시 */}
            {options.fps && <FpsMeter note={options.ghosts > 0 ? `ghosts ${options.ghosts}` : undefined} />}
          </div>
        </div>

        {/* 감정표현 (Task 029): 걷는 화면에서 다른 창이 없을 때만 (트리 전체 보기에서는 내 캐릭터가 작아 숨김)
            내 캐릭터가 멈춰 있으면 머리 위에 작은 😊 배지가 뜨고, 누르면 꽃잎 메뉴가 펼쳐집니다 (12.2: 캐릭터 누르기·왼쪽 아래 버튼은 걷기와 겹쳐 뺌) */}
        {/* 머리 위 「他の友達とも村を作ってみる？」 말풍선이 떠 있는 동안은 😊 배지를 숨깁니다 (같은 자리라 겹침, 12.8).
            「あとで」·「村を作る」 중 하나를 누르면 말풍선이 닫히면서 다시 보입니다 */}
        {emoteReady && !showPlayerBubble && (
          <EmoteWheel
            screen={characterScreen}
            open={wheelOpen}
            onToggle={() => setWheelOpen((prev) => !prev)}
            labels={{ open: t.emote, close: t.close, names: t.emoteNames }}
            onPick={playEmote}
          />
        )}
        {/* 함께 인사 (Task 030, 12.2 배너 시안 A안 "초대 카드"): 위쪽 가운데에 요청 카드(5초)와 하이파이브 완료 카드(2.6초)를 세로로 쌓습니다.
            내가 카드의 [하이파이브]를 누르면 요청 카드가 사라지고 같은 자리에 완료 카드가 떠서 "카드가 바뀐 것"처럼 보입니다 */}
        {emoteReady && (
          <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+92px)] z-40 flex flex-col items-center gap-2 px-4">
            <GreetCard
              store={greetStore}
              names={remoteNames}
              labels={{ name: t.greetName, sub: t.greetSub, accept: t.greetAccept }}
              onAccept={acceptGreet}
            />
            <HighfiveBanner
              message={highfiveBanner}
              labels={{ two: t.greetBanner, three: t.greetBanner3, four: t.greetBanner4 }}
              onDone={clearHighfiveBanner}
            />
          </div>
        )}

        {/* 촬영 클립이 아래 줄(트리 보기·안내 문구·메뉴)을 빼라고 했으면 그리지 않습니다 (F3ja) */}
        {!clip?.hideBottomBar && <BottomBar
          treeView={isTreeView}
          showHint={!overlayOpen && !isTreeView}
          labels={{ hint: t.tapHint, treeView: t.treeView, backToVillage: t.backToVillage, menu: t.menu, menuUnread: t.newsUnread }}
          menuBadge={hasUnreadNews(NEWS_SORTED, newsSeen)}
          onToggleTreeView={() => setTreeViewState((prev) => !prev)}
          onOpenMenu={openMenu}
        />}
      </div>
      )}

      {showHud && <Toast message={toast} onDone={clearToast} />}

      {/* 겹침 창들 (Overlay 뼈대 재사용) */}
      <Overlay
        open={overlay?.kind === "write"}
        onClose={closeWrite}
        title={t.writeLetterTitle.replace("{name}", writeTarget?.name ?? "")}
        // 편지 쓰기는 넓은 자리가 필요해서 화면을 거의 다 덮는 큰 창으로 엽니다 (잠금 뒤 안내만 보일 땐 작게)
        size={locked ? "full" : "auto"}
      >
        {writeTarget && (
          <LetterForm
            toName={writeTarget.name}
            fromName={me?.name ?? ""}
            initial={writeInitial}
            draft={writeDraft}
            mode={writeExisting ? "edit" : "new"}
            closed={!locked}
            onDraftChange={handleDraftChange}
            onSubmit={handleLetterSubmit}
            // 유료 편지지는 진짜 마을 + 서버에 Stripe 설정이 있을 때만 (연습 마을·촬영·설정 전에는 무료 5종만)
            premium={
              !isRealVillage
                ? undefined
                : paperSales
                  ? {
                      owned: paperOwned,
                      buying: paperBuying,
                      justUnlocked: paperJustUnlocked,
                      onBuy: (c, p) => void handlePaperBuy(c, p),
                      onRedeem: handlePromoRedeem,
                    }
                  : // 결제 키가 아직 없으면(Stripe 승인 전) 유료 편지지는 구경만: 「Coming soon」 (쿠폰 코드로는 열 수 있음)
                    {
                      owned: paperOwned,
                      buying: false,
                      justUnlocked: paperJustUnlocked,
                      comingSoon: true,
                      onBuy: () => {},
                      onRedeem: handlePromoRedeem,
                    }
            }
          />
        )}
      </Overlay>
      {/* 커플 마을 질문지 (12.25 전) */}
      <Overlay open={overlay?.kind === "couple"} onClose={closeOverlay} title={t.coupleTitle} size="full">
        {overlay?.kind === "couple" && couple && partner && (
          <QuestionSheet
            questions={couple.questions}
            answers={myAnswers}
            partnerName={partner.name}
            letterSent={sentTo.includes(partner.id)}
            onSave={handleAnswerSave}
            onWriteLetter={() => setOverlay({ kind: "write", residentId: partner.id })}
            editStep={overlay.editStep}
          />
        )}
      </Overlay>
      {/* 커플 마을 둘의 답 보기 (12.25 이후) */}
      <Overlay open={overlay?.kind === "coupleResults"} onClose={closeOverlay} title={t.coupleResultsTitle}>
        {couple && partner && (
          <CoupleAnswersView
            questions={couple.questions}
            myAnswers={myAnswers}
            partnerAnswers={partnerAnswers ?? {}}
            partnerName={partner.name}
          />
        )}
      </Overlay>
      <Overlay open={overlay?.kind === "letterbox"} onClose={closeOverlay} title={t.letterbox}>
        {couple && !locked && (
          <button type="button" onClick={() => setOverlay({ kind: "coupleResults" })} className={`${SECONDARY_BUTTON} mb-3`}>
            {t.coupleResultsOpen}
          </button>
        )}
        <LetterboxPanel
          received={received}
          sent={sentRows}
          locked={locked}
          daysLeft={dday.days}
          // 수정: 편지함을 닫고 그 친구에게 쓰는 창을 "고치기" 모드로 엽니다
          onRead={handleLetterRead}
          onEdit={(recipientId) => setOverlay({ kind: "write", residentId: recipientId })}
          onDelete={handleLetterDelete}
          couple={coupleLetterbox}
          guestSection={
            <GuestLettersSection
              villageId={village.id}
              isDemo={village.isDemo}
              onRead={(letter) => {
                const firstOpen = !readOpenedGuestLetters().has(letter.id);
                markGuestLetterOpened(letter.id);
                setOverlay({ kind: "readGuest", letter, firstOpen });
              }}
              houseCount={shownGuestCount}
              // 12.25 전(편지 받는 동안)에만 「家をレベルアップ」 창으로 바로 가는 버튼
              onOpenStoryShare={locked ? openStoryShareFromTag : undefined}
            />
          }
        />
      </Overlay>
      {/* 받은 편지 읽기 창. 닫으면 편지함으로 돌아갑니다 (다음 편지를 이어서 읽기 쉽게) */}
      <Overlay
        open={overlay?.kind === "read" && readingLetter !== undefined}
        onClose={() => setOverlay({ kind: "letterbox" })}
        title={t.letterReadTitle.replace("{name}", readingLetter?.senderName ?? "")}
      >
        {overlay?.kind === "read" && readingLetter && readingLetter.content !== null && (
          <LetterReader
            // key: 다른 편지를 열면 연출 상태를 처음부터 다시 시작합니다
            key={readingLetter.id}
            senderName={readingLetter.senderName ?? ""}
            content={readingLetter.content}
            paper={readingLetter.paper ?? DEFAULT_PAPER}
            firstOpen={overlay.firstOpen}
          />
        )}
      </Overlay>
      {/* 마을 밖에서 온 편지 읽기 창 (12.25부터). 닫으면 편지함으로 돌아갑니다 */}
      <Overlay
        open={overlay?.kind === "readGuest"}
        onClose={() => setOverlay({ kind: "letterbox" })}
        title={t.letterReadTitle.replace("{name}", overlay?.kind === "readGuest" ? overlay.letter.senderName : "")}
      >
        {overlay?.kind === "readGuest" && overlay.letter.content !== null && (
          <LetterReader
            key={overlay.letter.id}
            senderName={overlay.letter.senderName}
            content={overlay.letter.content}
            paper={overlay.letter.paper}
            firstOpen={overlay.firstOpen}
          />
        )}
      </Overlay>
      {/* 진행률 게이지 (F008) */}
      {/* 큰 창(Overlay)이 아니라 화면 아래의 얇은 띠라서, 마을이 그대로 보이고 누를 수도 있습니다 */}
      {overlay?.kind === "gauge" && (
        <GaugePanel
          level={decorLevel}
          percent={percent}
          names={t.decorNames}
          labels={{
            title: t.gaugeTitle,
            hint: t.gaugeHint,
            locked: t.gaugeLocked,
            secret: t.gaugeSecret,
            soon: t.gaugeSoon,
            nextIn: t.gaugeNextIn,
            complete: t.gaugeComplete,
            close: t.close,
          }}
          onPick={pickGaugeStage}
          onClose={closeOverlay}
        />
      )}
      {/* 꾸미기 (12.10 E2 회전 캐러셀): 화면을 덮는 창 대신, 카메라가 다가간 마을 위에 고르는 버튼만 얹습니다 */}
      {overlay?.kind === "customize" && (
        <DressCarousel
          parts={shownParts}
          onChange={changeDressDraft}
          onConfirm={() => void handlePartsConfirm(finalizeParts(shownParts))}
          onClose={closeOverlay}
          // 마을 꾸미기에는 맨 앞에 펫 탭이 있습니다 (12.11, 강아지만 고를 수 있고 나머지는 Coming soon)
          showPet
          onPreview={changeDressPreview}
          topRight={
            <button
              type="button"
              onClick={closeOverlay}
              aria-label={t.close}
              className="flex size-11 items-center justify-center rounded-full bg-white/85 shadow-[0_2px_10px_rgba(20,26,54,0.18)] transition active:scale-90"
              style={{ color: UI_COLORS.navy }}
            >
              <X className="size-5" strokeWidth={2.4} aria-hidden="true" />
            </button>
          }
        />
      )}
      <Overlay open={overlay?.kind === "nickname"} onClose={closeOverlay} title={t.nicknameTitle}>
        {/* key: 이름이 바뀌면 입력칸을 새 이름으로 다시 시작합니다 */}
        {me && <NicknameForm key={me.name} currentName={me.name} onConfirm={handleNicknameConfirm} />}
      </Overlay>
      {/* 정원 조절 창 (12.4): 만든 사람만 −/＋·저장, 다른 주민은 숫자만 봅니다 */}
      <Overlay open={overlay?.kind === "capacity"} onClose={closeCapacity} title={t.capacityMenu}>
        {overlay?.kind === "capacity" && capRange && (
          <CapacityEditor
            capacity={liveCapacity}
            residentCount={residentCount}
            range={capRange}
            canEdit={village.isCreator}
            labels={{
              title: t.capacityTitle,
              letters: t.capacityLetters,
              lettersValue: t.capacityLettersValue,
              peopleValue: t.capacityPeopleValue,
              unit: t.villageCapacityUnit,
              minus: t.villageCapacityMinus,
              plus: t.villageCapacityPlus,
              residents: t.capacityResidents,
              explain: t.capacityExplain,
              whenUp: t.capacityWhenUp,
              creatorOnly: t.capacityCreatorOnly,
              save: t.capacitySave,
            }}
            // 초대하러 가는 길에 저장을 누르면 기록합니다 (저장하면 창이 닫혀 초대 창으로는 가지 않음)
            onSave={
              overlay.next === "invite"
                ? (capacity: number) => {
                    logInviteStep("capacity_save");
                    return handleCapacitySave(capacity);
                  }
                : handleCapacitySave
            }
            next={
              overlay.next === "invite"
                ? { label: t.capacityNextInvite, hint: t.capacityLaterHint, onNext: continueToInvite }
                : undefined
            }
          />
        )}
      </Overlay>
      <Overlay open={overlay?.kind === "villageName"} onClose={closeOverlay} title={t.villageRenameTitle}>
        {/* key: 이름이 바뀌면 입력칸을 새 이름으로 다시 시작합니다 */}
        <VillageNameForm key={villageName} currentName={villageName} onConfirm={handleVillageNameConfirm} />
      </Overlay>
      {/* 마을 삭제 확인 (12.4): 닫으면 마을 목록 창으로 돌아갑니다 */}
      <Overlay open={overlay?.kind === "deleteVillage"} onClose={() => setOverlay({ kind: "villages" })} title={t.villageDeleteTitle}>
        {overlay?.kind === "deleteVillage" && (
          <DeleteVillageForm
            key={overlay.id}
            villageName={overlay.id === village.id ? villageName : overlay.name}
            onConfirm={() => handleDeleteVillage(overlay.id)}
          />
        )}
      </Overlay>
      {/* 계정 삭제 확인 (12.5): 닫으면 메뉴로 돌아갑니다 */}
      <Overlay open={overlay?.kind === "deleteAccount"} onClose={() => setOverlay({ kind: "menu" })} title={t.accountDeleteTitle}>
        {overlay?.kind === "deleteAccount" && <DeleteAccountForm onConfirm={handleDeleteAccount} />}
      </Overlay>
      {/* 마을 목록 (F017): 칸을 누르면 그 마을로 이동합니다 */}
      <Overlay open={overlay?.kind === "villages"} onClose={closeOverlay} title={t.villages}>
        <VillageListPanel
          items={villageItems}
          status={villageList.status}
          onSelect={selectVillage}
          onRetry={openVillages}
          // 마을 삭제는 진짜 마을에서만 (연습용 마을은 지울 마을이 없음)
          onDelete={village.isDemo ? undefined : (item) => setOverlay({ kind: "deleteVillage", id: item.id, name: item.name })}
        />
      </Overlay>
      <OrnamentEditSheet target={editingOrnament} design={draftDesign} onChange={handleOrnamentChange} onSave={handleOrnamentSave} onClose={closeOrnament} />
      {/* 스토리로 편지 받기: 내 편지 링크와 인스타 스토리 이미지 (안 B, 12.3) */}
      <StoryShareSheet
        open={overlay?.kind === "storyShare"}
        onClose={closeOverlay}
        villageId={village.id}
        isDemo={village.isDemo}
        level={myGuestLevel}
        count={shownGuestCount}
        couple={village.kind === "couple"}
        captureRef={storyCaptureRef}
        onToast={showToast}
        shoot={clip !== undefined}
      />
      {/* 초대 창: 초대 링크를 카카오톡·LINE으로 보내거나 복사 (12.4) */}
      <Overlay open={overlay?.kind === "invite"} onClose={closeOverlay} title={t.invite}>
        {overlay?.kind === "invite" && (
          <div style={{ color: UI_COLORS.navy }}>
            <InviteSharePanel link={inviteLink} villageName={villageName} villageId={village.isDemo ? undefined : village.id} />
          </div>
        )}
      </Overlay>
      <HowToPlay
        open={overlay?.kind === "howto"}
        onClose={closeHowTo}
        kind={village.kind}
        onInvite={offerInviteInHowTo ? inviteFromHowTo : undefined}
        onLater={offerInviteInHowTo ? laterFromHowTo : undefined}
      />
      {/* お知らせ 창 (12.5): 메뉴 맨 위 배너에서 열림. 닫으면 마을로 돌아갑니다 */}
      <NewsSheet
        open={overlay?.kind === "news"}
        initialId={overlay?.kind === "news" ? overlay.id : undefined}
        items={NEWS_SORTED}
        seenId={menuNewsSeen}
        locale={locale}
        labels={{
          title: t.newsTitle,
          isNew: t.newsNew,
          backToList: t.newsBackToList,
          backToMenu: t.menu,
          empty: t.newsEmpty,
          close: t.close,
          // 상세의 메뉴 그림: 「メニュー」 › 가리키는 줄 이름(실제 메뉴 버튼 글자와 같게)
          guide: { menu: t.menu, here: t.newsGuideHere, targets: { houseUpgrade: t.storyShare } },
          tabs: { all: t.newsTabAll, update: t.newsTabUpdate, event: t.newsTabEvent, fix: t.newsTabFix },
        }}
        onClose={closeOverlay}
        // 메뉴로 돌아가기: openMenu가 아니라 창만 바꿉니다 (NEW 표시 기준을 그대로 두려고)
        onBackToMenu={() => setOverlay({ kind: "menu" })}
      />
      <MenuSheet
        open={overlay?.kind === "menu"}
        labels={{
          title: t.menu,
          letterbox: t.letterbox,
          customize: t.customize,
          nickname: t.nickname,
          villageName: t.villageRename,
          capacity: t.capacityMenu,
          capacityValue: t.capacityMenuValue.replace("{n}", String(residentCount)).replace("{c}", String(liveCapacity)),
          invite: t.invite,
          storyShare: t.storyShare,
          villages: t.villages,
          skyMode: t.skyMode,
          skyNames: { day: t.skyDay, night: t.skyNight },
          language: t.language,
          howTo: t.howToOpen,
          logout: t.logout,
          deleteAccount: t.accountDelete,
          comingSoon: t.appComingSoon,
          instagram: t.instagram,
          news: {
            title: t.newsTitle,
            seeAll: t.newsSeeAll,
            isNew: t.newsNew,
            categories: { update: t.newsTabUpdate, event: t.newsTabEvent, fix: t.newsTabFix },
          },
        }}
        news={NEWS_SORTED}
        newsSeenId={menuNewsSeen}
        onOpenNews={(id) => setOverlay({ kind: "news", id })}
        // 메뉴의 기능 타일: 메뉴를 닫고(또는 다른 창으로 바꾸고) 그 기능을 실행합니다
        onOpenLetterbox={openLetterbox}
        onOpenCustomize={() => setOverlay({ kind: "customize" })}
        // 12.4: 예전에는 바로 복사만 했는데, 이제 초대 창을 열어 카카오톡·LINE으로 바로 보낼 수 있게 합니다
        onOpenInvite={openInvite}
        onOpenStoryShare={() => setOverlay({ kind: "storyShare" })}
        onOpenVillages={openVillages}
        onOpenHowTo={() => setOverlay({ kind: "howto" })}
        // 닉네임은 진짜 마을에서만 바꿀 수 있습니다 (연습용 마을은 저장할 곳이 없음)
        onOpenNickname={village.isDemo ? undefined : () => setOverlay({ kind: "nickname" })}
        // 마을 이름도 진짜 마을에서만, 주민이면 누구나 바꿀 수 있습니다 (Task 032)
        onOpenVillageName={village.isDemo ? undefined : () => setOverlay({ kind: "villageName" })}
        onOpenCapacity={capRange === null ? undefined : () => setOverlay({ kind: "capacity" })}
        sky={sky}
        onSkyChange={changeSky}
        locale={locale}
        onLocaleChange={changeLocale}
        onClose={closeOverlay}
        // 로그아웃: 로그인 상태(쿠키)를 지우고 로그인 화면으로 갑니다.
        // window.location으로 "새로 열기"를 해서, 브라우저에 남아 있던 이전 사람의 화면 기억도 함께 비웁니다
        // 계정 삭제는 진짜 마을에서만 (연습용 마을은 로그인 전일 수 있음)
        onDeleteAccount={village.isDemo ? undefined : () => setOverlay({ kind: "deleteAccount" })}
        onLogout={() => {
          closeOverlay();
          void createSupabaseClient()
            .auth.signOut()
            .catch(() => undefined)
            // 일부러 router.push가 아닌 "새로 열기"를 씁니다 (이전 사람의 화면 기억을 비우기 위해)
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            .finally(() => window.location.assign("/"));
        }}
      />
    </main>
    </LocaleContext.Provider>
  );
}
