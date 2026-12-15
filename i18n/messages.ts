// 화면에 보이는 문구를 일본어·한국어·영어로 한곳에 모아 두는 "문구 사전"입니다.
// (영어 문구는 길어서 messagesEn.ts에 따로 두고, 여기서 불러와 합칩니다)
// 화면 코드에는 글자를 직접 쓰지 않고, 여기서 꺼내 씁니다.
// 그래야 문구를 고칠 때 이 파일 하나만 보면 되고, 두 언어가 어긋나지 않습니다.

import type { PremiumPaperKey } from "@/lib/letters/papers";
import { withJaBreaks } from "./jaLineBreak";
import { en } from "./messagesEn";
import { zh } from "./messagesZh";
import { zhTw } from "./messagesZhTw";

/** 지원하는 언어: ja(일본어), ko(한국어), en(영어, 12.4 추가), zh(중국어 간체, 12.14 추가), zh-TW(중국어 번체·대만, 12.14 추가) */
export type Locale = "ja" | "ko" | "en" | "zh-TW" | "zh";

/** 지원하는 언어 목록. 버튼에 보이는 칸은 i18n/languageChoices.ts가 정합니다 */
export const LOCALES: readonly Locale[] = ["ja", "ko", "en", "zh-TW", "zh"];

/** 중국어(간체·번체) 화면인지 */
export function isChinese(locale: Locale): locale is "zh" | "zh-TW" {
  return locale === "zh" || locale === "zh-TW";
}

/** 문구 사전의 모양(키 목록). 두 언어 모두 이 모양을 똑같이 지켜야 합니다. */
export type Messages = {
  /** 서비스 이름 (언어와 상관없이 같음) */
  appName: string;
  /** 첫 화면 아래쪽 안내 문구 */
  tagline: string;
  /** 겹쳐 뜨는 창의 닫기 버튼 (화면 읽기 도구용 이름) */
  close: string;
  /** 내 집 위에 뜨는 이름표 */
  myHouse: string;
  /** 내 집 이름표 버튼 설명 (화면 읽기용). {n}: 받은 통수, {next}: 다음 단계 통수 */
  myHouseProgressLabel: string;
  /** 내 집 장식을 다 채웠을 때 이름표 버튼 설명 (화면 읽기용) */
  myHouseDoneLabel: string;
  /** 3D 마을을 불러오는 동안 보이는 문구 */
  villageLoading: string;
  /** 우체통 접근성 이름 (화면 읽기 도구용). {name} 자리에 주민 이름이 들어갑니다 */
  mailboxLabel: string;
  /** 편지를 이미 보낸 우체통의 표시 이름 */
  mailboxSent: string;
  /** 내 우체통 가까이 갔을 때 뜨는 버튼 */
  openLetterboxPrompt: string;
  /** 크리스마스까지 남은 날 표시. {n} 자리에 숫자가 들어갑니다 (예: "D-30") */
  ddayLabel: string;
  /** 12.25 ~ 12.26에 D-day 자리에 보이는 글자 */
  merryChristmas: string;
  /** 화면에 오류가 나서 다시 불러와야 할 때 보이는 창: 제목·다시 불러오기·뒤로 (app/global-error.tsx) */
  errorPageTitle: string;
  errorPageReload: string;
  errorPageBack: string;
  /** D-day 숫자 아래 작은 글자 */
  untilChristmas: string;
  /** 화면 읽기 도구용: 진행률 */
  progressAria: string;
  /** 진행률 게이지 (F008): 제목 / 안내 한 줄 / 잠긴 단계 표시 */
  gaugeTitle: string;
  gaugeHint: string;
  gaugeLocked: string;
  /** 아직 못 간 단계를 눌렀을 때: 어떤 장식인지 알려 주지 않는 문구 */
  gaugeSecret: string;
  /** 도장 카드(11.30 G안): 오른쪽 위 작은 글자 "도장 6 / 10" ({n} = 찍힌 도장 수) */
  gaugeStampCount: string;
  /** 다음 도장까지 남은 진행률 ({n} = 남은 %) */
  gaugeNextIn: string;
  /** 다음에 찍힐 칸 안의 글자 */
  gaugeSoon: string;
  /** 10개를 다 찍었을 때 */
  gaugeComplete: string;
  /** 정원 조절(12.4): 메뉴 줄의 이름 */
  capacityMenu: string;
  /** 메뉴 줄 오른쪽의 값 ({n} = 지금 주민 수, {c} = 정원) */
  capacityMenuValue: string;
  /** 정원 조절 창의 질문 (숫자 위) */
  capacityTitle: string;
  /** 정보 카드: "트리 완성에 필요한 편지" 이름 (값은 capacityLettersValue). 숫자를 바꾸면 바로 바뀝니다 */
  capacityLetters: string;
  /** 편지 수 값 ({n}) */
  capacityLettersValue: string;
  /** 사람 수 값 ({n}) */
  capacityPeopleValue: string;
  /** 지금 모인 사람 수 ({n}) */
  capacityResidents: string;
  /** 정원이 무엇인지 한 줄 설명 */
  capacityExplain: string;
  /** 정원을 늘렸을 때 미리 알려 주는 말 */
  capacityWhenUp: string;
  /** 만든 사람이 아닐 때 */
  capacityCreatorOnly: string;
  /** 저장 버튼 */
  capacitySave: string;
  /** 처음 초대할 때 정원 창의 버튼 (누르면 초대 창으로 넘어감) */
  capacityNextInvite: string;
  /** 처음 초대할 때 정원 창의 안심 문구 */
  capacityLaterHint: string;
  /** 저장한 뒤 잠깐 뜨는 알림 ({n} = 새 정원) */
  capacitySaved: string;
  /** 저장 실패 */
  capacityFailed: string;
  /** 걷기 안내 */
  tapHint: string;
  /** 트리 전체 보기 / 마을로 돌아가기 버튼 */
  treeView: string;
  /** 둥근 버튼 아래 작은 글자 (트리 보기 / 마을로) */
  backToVillage: string;
  /** 아이콘 버튼 이름 */
  letterbox: string;
  customize: string;
  invite: string;
  menu: string;
  /** 감정표현 (Task 029): 펼치기 버튼 이름과, 동작마다 버튼 이름 (화면 읽기용) */
  emote: string;
  emoteNames: { hello: string; like: string; party: string; cold: string; wow: string };
  /** 함께 인사 (Task 030). {name} 자리에 이름이 들어갑니다 */
  greetName: string;
  greetSub: string;
  greetAccept: string;
  /** 하이파이브 배너: "하은님 ✋✋ 민준님 하이파이브!" 끝말과, 배너에서 나를 부르는 말 */
  greetBanner: string;
  /** 같은 요청에 여럿이 받아 3명·4명이 함께 하이파이브했을 때 */
  greetBanner3: string;
  greetBanner4: string;
  greetMe: string;
  /** 친구에게 쓰는 편지 창 제목. {name} 자리에 이름 */
  writeLetterTitle: string;
  /** 초대 링크 복사 결과 안내 */
  inviteCopied: string;
  inviteCopyFailed: string;
  /** 주민 1명일 때 보이는 초대 카드 */
  inviteCopyButton: string;
  /** 초대 링크를 메신저로 바로 보내기 (12.4). inviteMessage의 {name} 자리에 마을 이름 */
  inviteShareKakao: string;
  inviteShareLine: string;
  /** 인스타그램 DM으로 보내기 (12.4): 링크를 복사해 두고 인스타 DM 목록을 엽니다 */
  inviteShareInstagram: string;
  inviteInstagramCopied: string;
  /** 인스타 앱 주소로 바로 열기에 실패했을 때: 한 번 더 누르면 공유 창이 열린다고 안내 */
  inviteInstagramRetry: string;
  inviteShareMore: string;
  inviteMessage: string;
  /** 카카오 스크립트를 못 쓸 때: 링크를 복사하고 카카오톡에 붙여 넣으라고 안내 */
  inviteKakaoFallback: string;
  inviteShareFailed: string;
  /** 메뉴 창 */
  logout: string;
  /** 메뉴: 하늘(시간대) 고르기와 세 가지 이름 */
  skyMode: string;
  skyDay: string;
  skyNight: string;
  /** 메뉴: 언어 고르기 */
  language: string;
  appComingSoon: string;
  /** 공식 인스타그램 링크 이름 (로그인 화면 아이콘·메뉴 줄) */
  instagram: string;
  /** 메뉴 맨 위 업데이트 소식 카드 (12.5) */
  newsTitle: string;
  newsNew: string;
  /** 「すべて見る」: 메뉴 배너에서 お知らせ 창 열기 */
  newsSeeAll: string;
  /** お知らせ 창의 탭 이름 */
  newsTabAll: string;
  newsTabUpdate: string;
  newsTabEvent: string;
  newsTabFix: string;
  /** 상세에서 목록으로 돌아가기 */
  newsBackToList: string;
  /** 이 탭에 소식이 없을 때 */
  newsEmpty: string;
  /** お知らせ 상세의 메뉴 그림에서 가리키는 줄 위 말풍선 (12.5) */
  newsGuideHere: string;
  /** 메뉴 버튼에 빨간 점이 있을 때 화면 읽기 도구가 덧붙여 읽는 말 */
  newsUnread: string;
  /** 개발용 단계 슬라이더 이름 (?dev일 때만 보임) */
  devLevel: string;
  /** 장식 단계가 올라갔을 때 뜨는 안내 카드의 제목. {n} 자리에 진행률 숫자가 들어갑니다 */
  decorLevelUpTitle: string;
  /** 단계가 오른 순간 "몇 % 달성!" 아래에서 새 장식 이름 앞에 붙는 말 */
  decorNewLabel: string;
  /** 트리 장식(오너먼트)이 달리는 단계(20·40·60%)에서는 이름 대신 이 한 줄만 보여 줍니다 (11.30 사용자 요청) */
  decorOrnamentAdded: string;
  /** 재방문 배너 (Task 020): 없는 동안 새 장식이 달렸을 때 */
  revisitOrnament: string;
  /** 여러 단계가 한꺼번에 올랐을 때 장식 이름 뒤에 붙는 말. {n} = 나머지 단계 수 */
  revisitOrnamentMore: string;
  /** 재방문 배너: 12.25 이후 처음 들어왔을 때 */
  revisitUnlock: string;
  /** 초대받은 사람의 첫 편지 뒤 머리 위 말풍선 (12.8, PlayerBubble.tsx) */
  newVillagePrompt: string;
  newVillagePromptCta: string;
  /** 단계마다 새로 생기는 장식 이름 (첫 번째 = 10%, 열 번째 = 100%). 순서는 lib/decor/decorTable.ts의 DECOR_STAGES와 같습니다 */
  decorNames: readonly string[];
  /** 편지 쓰기 창 (F004·F006). {name} 자리에 이름, {max} 자리에 글자 수 제한 */
  letterTo: string;
  letterFrom: string;
  letterInputPlaceholder: string;
  letterLockNote: string;
  letterSend: string;
  letterEdit: string;
  letterSent: string;
  letterEdited: string;
  letterTooLong: string;
  /** 12.25부터 편지 쓰기가 끝났을 때 */
  lettersClosed: string;
  /** 편지지 고르기 (이름은 화면 읽기 도구용) */
  letterPaper: string;
  /** 편지지 이름 (12.3 디자인 교체. 옛 키 이름은 그대로, 보이는 이름만 바뀜 → lib/letters/papers.ts) */
  paperPlain: string;
  paperSnow: string;
  paperTree: string;
  paperKnit: string;
  paperCandy: string;
  /** 유료 편지지 세트 (12.9): 20종 이름, 고르기 버튼, 결제 안내 */
  premiumPaperNames: Record<PremiumPaperKey, string>;
  /** 결제 버튼 ({price} 자리에 가격) */
  paperUnlockButton: string;
  paperPrice: string;
  /** 결제 준비 중일 때 결제 버튼 자리에 보이는 문구 */
  paperComingSoon: string;
  /** 홍보 협업 쿠폰 코드 (12.11): 입력 열기·입력칸·적용 버튼·오류 */
  promoEnter: string;
  promoPlaceholder: string;
  promoApply: string;
  promoInvalid: string;
  promoExpired: string;
  promoSoldOut: string;
  promoFailed: string;
  /** 편지지 줄 오른쪽 › 버튼 (화면 읽기 도구용 이름) */
  paperRowNext: string;
  paperRowPrev: string;
  paperUnlocked: string;
  paperBuyFailed: string;
  letterPaperLocked: string;
  /** 임시 저장 */
  letterDraftRestored: string;
  letterDraftDiscard: string;
  letterDraftSaved: string;
  /** 보내는 중 연출 동안 화면 읽기 도구가 읽는 말 */
  letterSending: string;
  /** 편지함 창 (F005·F006). {n} 자리에 남은 날 */
  letterboxReceived: string;
  letterboxSent: string;
  letterLocked: string;
  letterLockedUntil: string;
  /** 편지 읽기 창의 제목. {name} = 보낸 사람 */
  letterReadTitle: string;
  /** 아직 열어 보지 않은 편지에 붙는 표시 */
  letterUnread: string;
  /** 안 읽은 편지 줄의 안내 (내용 대신 보여 줌) */
  letterTapToOpen: string;
  /** 봉투가 열리는 동안의 안내 (누르면 연출을 건너뜀) */
  letterOpenHint: string;
  /** 유료 편지지 봉투의 안내: 왁스 봉인을 눌러야 열립니다 */
  letterSealHint: string;
  letterboxEmptyReceived: string;
  letterboxEmptySent: string;
  letterEditedMark: string;
  edit: string;
  letterDelete: string;
  letterDeleteConfirm: string;
  letterDeleted: string;
  cancel: string;
  /** 캐릭터 꾸미기 창 (F016): 머리 + 부위 5가지 이름 */
  partHair: string;
  partTop: string;
  partBottom: string;
  partScarf: string;
  partGloves: string;
  partShoes: string;
  partNone: string;
  /** 꾸미기: 펫 탭 (12.11), 펫 이름 (lib/character/pets.ts의 PET_KEYS), 아직 고를 수 없는 펫 표시 */
  partPet: string;
  petNames: Record<string, string>;
  petComingSoon: string;
  customizeConfirm: string;
  customizeSaved: string;
  /** 꾸미기: 캐릭터 고르기 (여자·남자) */
  characterBase: string;
  baseGirl: string;
  baseBoy: string;
  /** 꾸미기: 모양·색 고르기 묶음 이름 */
  partShape: string;
  partColor: string;
  /** 머리 색 이름 (색 키 → 이름. 키는 lib/character/parts.ts의 HAIR_COLORS) */
  hairColorNames: Record<string, string>;
  /** 옷 모양 이름 (모양 키 → 이름. 키는 lib/character/parts.ts의 PART_SHAPES) */
  shapeNames: Record<string, string>;
  /** 색 이름 (색 키 → 이름. 키는 lib/character/parts.ts의 PART_COLORS) */
  colorNames: Record<string, string>;
  /** 트리 장식 바꾸기 (Task 027): 창 제목 / 바꾸기 버튼 / 결과 알림
   *  (장식을 누르면 바꿀 수 있다는 안내는 11.30 사용자 요청으로 화면에서 빼고 이용 방법 3단계 설명에 넣었습니다) */
  ornamentEditTitle: string;
  ornamentEditButton: string;
  ornamentEdited: string;
  /** 2·3·4단계에서 고르는 것의 묶음 이름 (마을 진행률 50·80·100%에 하나씩 열립니다) */
  ornamentPickTitles: readonly string[];
  /** 아직 열리지 않은 탭을 눌렀을 때의 안내. {n} 자리에 열리는 진행률(%)이 들어갑니다 */
  ornamentLockedAt: string;
  /** 장식 단계 표시. {n} 자리에 1~4 */
  ornamentStage: string;
  /** 주사위 버튼(아무거나 골라 주기)의 이름 */
  ornamentShuffle: string;
  /** 종류마다 2·3·4단계에서 고르는 무늬 이름. 개수는 lib/decor/ornamentKinds.ts의 PICK_COUNTS와 같아야 합니다 */
  ornamentOptionNames: Record<string, string[][]>;
  /** 고르기 묶음 이름: 모양 / 색 */
  ornamentShape: string;
  ornamentColor: string;
  ornamentFailed: string;
  /** 장식 종류 이름 (키는 lib/decor/ornamentKinds.ts의 ORNAMENT_KINDS) */
  ornamentKindNames: Record<string, string>;
  /** 로그인 화면 (F010·F012) */
  loginWithLine: string;
  loginWithKakao: string;
  /** 구글 로그인 버튼 (12.1) */
  loginWithGoogle: string;
  /** 첫 화면의 큰 버튼 (12.7): 로그인 없이 마을 만들기를 시작합니다 */
  startCta: string;
  /** 첫 화면 버튼 위 남은 날짜 (12.7 D안). {days}에 숫자가 들어갑니다 */
  landingDaysLeft: string;
  /** 위와 같지만 하루 남았을 때 (영어 단수형용) */
  landingDaysLeftOne: string;
  /** 첫 화면의 작은 「ログイン」 (12.7): 이미 가입한 사람이 로그인 버튼을 펼칩니다 */
  loginLink: string;
  /** 첫 화면 「ログイン」 앞의 작은 글자 (12.8): 이미 가입한 사람을 위한 안내 */
  haveAccount: string;
  /** 첫 화면 로고 아래 한 줄 (12.8): 배경 영상 장면에 맞춰 차례로 바뀝니다. 순서는 lib/landing/scenes.ts의 장면표와 같습니다
   *  (우체통에 편지 → 트리 장식·큰 별 → 광장) */
  landingScenes: readonly [string, string, string];
  /** 큰 로그인 버튼 아래, 나머지 로그인 방법을 펼치는 작은 글자 (12.7) */
  otherLoginMethods: string;
  /** 마을 만들기 마지막 단계(/start)의 버튼: "가입"이 아니라 "하던 걸 이어 하기"로 들리게 (12.8). 카카오는 카카오 버튼 규칙 때문에 loginWithKakao 그대로 */
  continueWithLine: string;
  continueWithGoogle: string;
  otherContinueMethods: string;
  /** 마을 만들기 마지막 단계에서 손 흔드는 내 캐릭터의 말풍선 (12.8) */
  homeSceneBubble: string;
  /** 초대받은 사람에게 캐릭터가 하는 말 (금색 초대 알약 대신, 12.15) */
  inviteBubble: string;
  /** 옷 입히기를 마친 뒤 로그인 단계의 제목 (12.7) */
  startLoginTitle: string;
  /** 만들기 단계의 뒤로 가기 버튼 이름 (화면 읽기 도구용, 12.7) */
  startBack: string;
  /** 카카오톡·LINE 같은 앱 안 브라우저에서 구글 버튼을 눌렀을 때 안내 (구글이 앱 안 로그인을 막음) */
  googleInAppHint: string;
  /** 위 안내 밑의 「링크 복사」 버튼 (12.6). Safari·Chrome에 붙여 넣어 열게 합니다 */
  googleInAppCopy: string;
  googleInAppCopied: string;
  invitedTo: string;
  /** 초대 링크로 다시 온 기존 주민이 옷 입히기를 건너뛰고 로그인하는 길 (12.9). 뒤에 loginLink가 붙습니다 */
  inviteResidentLogin: string;
  /** 마을 화면의 "이용 방법" 안내 (마을에 처음 들어오면 한 번 자동으로 뜨고, 메뉴에서 다시 볼 수 있습니다) */
  howToOpen: string;
  howToTitle: string;
  howToStep1Title: string;
  howToStep1Desc: string;
  howToStep2Title: string;
  howToStep2Desc: string;
  howToStep3Title: string;
  howToStep3Desc: string;
  /** 4단계: 장식 꾸미기 (12.2 추가) */
  howToStep4Title: string;
  howToStep4Desc: string;
  howToStart: string;
  howToNext: string;
  howToBack: string;
  /** 이용 방법 마지막 단계의 초대 버튼 (만든 사람이 아직 혼자일 때만, 12.5). 커플 마을은 couple 쪽 */
  howToInvite: string;
  howToInviteCouple: string;
  /** 초대 버튼 아래 "나중에" (누르면 그냥 닫힘) */
  howToLater: string;
  /** 예: "4단계 중 {n}단계" (화면 읽기 도구용). {total}은 전체 단계 수 */
  howToStepOf: string;
  /** 로그인 실패·취소 안내 (로그인 화면에 ?error=... 로 왔을 때) */
  loginCancelled: string;
  loginFailed: string;
  loginStateMismatch: string;
  loginConfigError: string;
  /** 주민이 아닌 마을 주소로 들어왔을 때 */
  notResidentNotice: string;
  /** 저장에 실패했을 때 (꾸미기 값 등) */
  saveFailed: string;
  /** 마을에서 쓰는 닉네임 (메뉴 줄 이름, 입력칸 이름) */
  nickname: string;
  nicknameTitle: string;
  /** 마을 만들기·초대 화면의 닉네임 입력칸 이름표 */
  nicknameLabel: string;
  nicknameDesc: string;
  nicknamePlaceholder: string;
  nicknameTooLong: string;
  nicknameConfirm: string;
  nicknameSaved: string;
  /** 마을 이름 바꾸기 (Task 032): 메뉴 줄 이름·창 제목·버튼·안내 */
  villageRename: string;
  villageRenameTitle: string;
  villageRenameConfirm: string;
  villageRenamed: string;
  /** 다른 주민이 이름을 바꿨을 때 안내. {name} = 바꾼 사람, {village} = 새 마을 이름 */
  villageRenamedBy: string;
  /** 마을 삭제 (12.4): 주민이면 누구나. 메뉴 줄 이름·창 제목·경고·설명({village}=마을 이름)·허락 확인·버튼·실패 */
  villageDelete: string;
  villageDeleteTitle: string;
  villageDeleteWarning: string;
  villageDeleteDesc: string;
  villageDeleteAgree: string;
  villageDeleteConfirm: string;
  villageDeleteFailed: string;
  /** 다른 마을을 지운 뒤 안내 */
  villageDeleted: string;
  /** 계정 삭제 (12.5): 메뉴 맨 아래 링크·확인 창 제목·경고·설명·동의 칸·버튼·실패 안내 */
  accountDelete: string;
  accountDeleteTitle: string;
  accountDeleteWarning: string;
  accountDeleteDesc: string;
  accountDeleteAgree: string;
  accountDeleteConfirm: string;
  accountDeleteFailed: string;
  /** 초대 화면 (12.4): 지금 어느 계정으로 들어가는지 ({provider}=LINE·카카오·Google) + 다른 계정으로 바꾸기 */
  inviteSignedInAs: string;
  inviteSwitchAccount: string;
  /** 로그인 수단 이름 */
  providerKakao: string;
  /** 편지를 저장하지 못했을 때 / 그 사람에게 이미 보낸 편지가 있을 때 */
  letterSaveFailed: string;
  /** 편지를 지우지 못했을 때 (네트워크 끊김 등) */
  letterDeleteFailed: string;
  letterAlreadySent: string;
  /** 마을 만들기 */
  createVillageFailed: string;
  creatingVillage: string;
  /** 이미 마을이 있는 사람이 로그인 전 만들기를 마쳤을 때 (12.8) */
  draftHasVillageTitle: string;
  draftGoMyVillage: string;
  draftMakeNew: string;
  /** 초대 화면 */
  inviteInvalidTitle: string;
  inviteInvalidDesc: string;
  inviteCoupleFull: string;
  /** 친구 마을이 이미 가득 찼을 때 ({max} = 최대 인원) */
  inviteVillageFull: string;
  inviteJoinFailed: string;
  backToStart: string;
  /** 초대 링크 입구 */
  inviteLandingTitle: string;
  inviteEnter: string;
  /** 마을 만들기 화면 (F011·F012) */
  createVillageTitle: string;
  /** 마을 만들기 카드 화면 (12.4): 위쪽 질문. \n 자리에서 줄을 바꿉니다 (12.5, 영어는 한 줄) */
  createVillageQuestion: string;
  /** 카드 이름: 친구와 / 연인과 */
  kindFriendsCard: string;
  kindCoupleCard: string;
  /** 자동 마을 이름 ({name} = 닉네임) */
  autoVillageName: string;
  /** 닉네임이 없을 때의 마을 이름 */
  autoVillageNameFallback: string;
  villageNameLabel: string;
  villageNamePlaceholder: string;
  villageNameTooLong: string;
  villageKindLabel: string;
  kindFriends: string;
  kindFriendsDesc: string;
  kindCouple: string;
  kindCoupleDesc: string;
  /** 마을 만들기: 정원(목표 인원) 고르기 */
  villageCapacityLabel: string;
  villageCapacityUnit: string;
  villageCapacityMinus: string;
  villageCapacityPlus: string;
  createVillageButton: string;
  villageCreated: string;
  inviteLinkLabel: string;
  goCustomize: string;
  // ── 마을 목록 (F017, Task 017) ──
  villages: string;
  villageCurrent: string;
  villageResidentCount: string;
  /** 친구 마을의 인원 표시 ({n} = 지금 주민 수, {c} = 정원) */
  villageResidentCapacity: string;
  villageMyName: string;
  villageNew: string;
  /** 넘기는 카드: 다른 마을을 보고 있을 때 아래 버튼 */
  villageGoHere: string;
  /** 넘기는 카드: 지금 마을을 보고 있을 때 아래 버튼 */
  villageStayingHere: string;
  /** 몇 번째 카드인지 ({i}: 지금 번호, {n}: 전체 수) */
  villageSlideOf: string;
  /** 트리 장식 단계 ({l}: 0~10) */
  villageDecorLevel: string;
  villagePrev: string;
  villageNext: string;
  /** 점 버튼: {i}번째 카드로 ({i}: 번호) */
  villageGoToSlide: string;
  villageListError: string;
  villageRetry: string;
  villageBack: string;
  villageDemoNotice: string;
  // ── 커플 질문지 (F009, Task 018) ──
  /** 질문 모음 20개 (번호 순서). 🎲 질문은 a·b 선택지가 있음 (lib/couple/questions.ts) */
  coupleQuestions: readonly CoupleQuestionText[];
  /** 질문지 창 제목 */
  coupleTitle: string;
  /** 질문지 창 위쪽 안내 ({name} = 상대 이름) */
  coupleIntro: string;
  /** 몇 번째인지 ({n} / {total}) */
  coupleStep: string;
  coupleLetterLabel: string;
  /** 🎲 질문의 두 줄 제목 */
  coupleChoiceMe: string;
  coupleChoiceGuess: string;
  couplePlaceholder: string;
  /** 질문 카드 아래 안내: 답은 12.25에 열림 */
  coupleLockNote: string;
  coupleSaveNext: string;
  coupleSaveEdit: string;
  coupleSaveFailed: string;
  /** 마지막 장: 편지 쓰기로 넘어가는 안내와 버튼 */
  coupleLetterStep: string;
  coupleLetterButton: string;
  coupleLetterEdit: string;
  /** 질문을 다 답하지 않았을 때 편지 장의 안내 ({n} = 남은 질문 수) */
  coupleLetterLocked: string;
  /** 12.25 이후 결과 보기 */
  coupleResultsTitle: string;
  coupleResultsOpen: string;
  coupleMe: string;
  coupleGuessRight: string;
  coupleGuessWrong: string;
  coupleNoAnswer: string;
  /** 커플 마을 우체통 말풍선 버튼. {done} = 끝낸 수(답 + 편지), {total} = 10 */
  coupleMailboxPrompt: string;
  /** 답을 봉투에 담는 연출 중 (화면 읽기 도구용) / 담은 뒤 안내 */
  coupleSealing: string;
  /** 답을 담은 뒤 안내 ({name} = 상대 이름, 질문은 상대 포스트에서만 이어 씀 12.4) */
  coupleSealed: string;
  /** 🎲 답 미리보기 ({me} = 내 선택, {guess} = 상대 선택 예상) */
  coupleAnswerChoicePreview: string;
  /** 커플 마을 편지함 "보낸 편지"가 비었을 때 ({name} = 상대 이름) */
  coupleEmptySent: string;
  /** 커플 마을 전용 이용 방법 (4단계) */
  coupleHowToTitle: string;
  coupleHowToStep1Title: string;
  coupleHowToStep1Desc: string;
  coupleHowToStep2Title: string;
  coupleHowToStep2Desc: string;
  coupleHowToStep3Title: string;
  coupleHowToStep3Desc: string;
  coupleHowToStep4Title: string;
  coupleHowToStep4Desc: string;
  // ── 마을 밖 편지: 공개 편지 쓰기 화면 /to/코드 (안 B, 12.3) ──
  /** {name} = 받는 사람 */
  guestPageTitle: string;
  guestPageDesc: string;
  guestNameLabel: string;
  guestNamePlaceholder: string;
  guestStart: string;
  guestSentTitle: string;
  /** {name}의 집 Lv.{lv} */
  guestHouseLevel: string;
  /** 집 단계 이름 (0~5) */
  guestLevelNames: readonly string[];
  /** 집 업그레이드 창 진행률 막대 아래 짧은 단계 이름 (Lv.1~5, 12.5 B안) */
  guestLevelShortNames: readonly string[];
  guestMakeOwn: string;
  guestInvalidTitle: string;
  guestInvalidDesc: string;
  guestClosedTitle: string;
  guestClosedDesc: string;
  guestTooMany: string;
  guestSendFailed: string;
  /** 링크 미리보기 설명 ({name} = 받는 사람) */
  guestShareTitle: string;
  guestShareDesc: string;
  // ── 마을 밖 편지: 스토리 공유·밖 편지함·실시간 업그레이드 (안 B, 12.3) ──
  storyShare: string;
  /** 다음 단계 선물 상자 위 말풍선 ({n} = 남은 통수) */
  storyLettersLeft: string;
  /** 공유 아이콘 줄의 이름: 스토리 · 더 보기 */
  storyIconStory: string;
  storyIconMore: string;
  /** 아이콘 줄 아래 분홍 알약: 스토리에는 링크 스티커로 */
  storyStickerHint: string;
  /** 링크 칸 오른쪽 버튼 */
  storyCopy: string;
  storyShareDesc: string;
  storySaveImage: string;
  /** 「LINEで送る」 버튼과 그 아래 한 줄, LINE으로 나가는 글, 인스타 쪽 구분선 (12.5 A안) */
  storyLineButton: string;
  storyLinkCopied: string;
  storyShareUnsupported: string;
  storyLoadFailed: string;
  storyDemo: string;
  /** 공유 이미지에 들어가는 글 */
  storyImageHeadline: string;
  storyImageSub: string;
  storyImageSticker: string;
  /** 편지함 "밖에서 온 편지" 구역 ({n} = 통수) */
  guestLettersTitle: string;
  guestLettersCount: string;
  guestLettersLocked: string;
  /** 실시간 집 업그레이드 안내 ({name} = 주민, {lv} = 단계) */
  guestLevelUpMine: string;
  guestLevelUpOther: string;
};

/** 질문 하나의 문구. 🎲 질문이면 a·b 선택지가 있습니다 */
export type CoupleQuestionText = { q: string; a?: string; b?: string };

// satisfies: "두 언어 모두 Messages 모양을 빠짐없이 지켰는지" 타입스크립트가 검사해 줍니다.
// 한쪽에만 문구를 추가하면 빨간 줄(오류)이 떠서 실수를 막아 줍니다.
const messages = {
  ja: {
    appName: "How's your Christmas",
    tagline: "手紙が届く度に、ツリーと家が飾られていきます",
    close: "閉じる",
    myHouse: "私の家",
    myHouseProgressLabel: "届いた手紙{n}通、{next}通で次の飾り。タップして家をレベルアップ",
    myHouseDoneLabel: "家の飾りが完成！押してストーリーで自慢する",
    villageLoading: "村へ向かっています…",
    mailboxLabel: "{name}さんのポスト",
    mailboxSent: "送りました",
    openLetterboxPrompt: "届いた手紙を見る",
    ddayLabel: "D-{n}",
    merryChristmas: "Merry Christmas",
    errorPageTitle: "うまく表示できませんでした",
    errorPageReload: "読み込み直す",
    errorPageBack: "戻る",
    untilChristmas: "クリスマスまで",
    progressAria: "進行度",
    gaugeTitle: "ツリーの飾りつけ",
    gaugeHint: "タップで場所を見る",
    gaugeLocked: "まだ",
    gaugeSecret: "何が飾られるかはお楽しみ",
    gaugeStampCount: "スタンプ {n} / 10",
    gaugeNextIn: "次のスタンプまで あと{n}%",
    gaugeSoon: "もうすぐ",
    gaugeComplete: "スタンプコンプリート！",
    capacityMenu: "村の定員",
    capacityMenuValue: "{c}人中{n}人",
    capacityTitle: "何人で集まりますか？",
    capacityLetters: "ツリー完成に必要な手紙",
    capacityLettersValue: "{n}通",
    capacityPeopleValue: "{n}人",
    capacityResidents: "今いる人",
    capacityExplain: "定員の全員がおたがいに1通ずつ手紙を送ると、ツリーが完成します",
    capacityWhenUp: "飾りが少し外れることがあります",
    capacityCreatorOnly: "定員は村を作った人だけが変えられます",
    capacitySave: "保存する",
    capacityNextInvite: "友達を招待する",
    capacityLaterHint: "迷ったら3人でOK",
    capacitySaved: "定員を{n}人にしました",
    capacityFailed: "定員を変えられませんでした。もう一度お試しください",
    tapHint: "タップした場所まで歩いていきます",
    treeView: "ツリー全体を見る",
    backToVillage: "村に戻る",
    letterbox: "ポスト",
    customize: "着せ替え",
    invite: "招待",
    menu: "メニュー",
    emote: "リアクション",
    emoteNames: { hello: "やあ", like: "すき", party: "おめでとう", cold: "さむい", wow: "びっくり" },
    greetName: "{name}さん",
    greetSub: "ハイタッチしよう！",
    greetAccept: "ハイタッチ",
    greetBanner: "ハイタッチ成功！",
    greetBanner3: "3人でハイタッチ成功！",
    greetBanner4: "4人でハイタッチ成功！",
    greetMe: "あなた",
    writeLetterTitle: "{name}さんへ手紙を書く",
    inviteCopied: "招待リンクをコピーしました。グループLINEに貼り付けて送ってください",
    inviteCopyFailed: "コピーに失敗しました。リンクを長押ししてコピーしてください",
    inviteCopyButton: "リンクをコピー",
    inviteShareKakao: "カカオトークで送る",
    inviteShareLine: "LINEで送る",
    inviteShareInstagram: "インスタのDMで送る",
    inviteInstagramCopied: "リンクをコピーしました。インスタのDMに貼り付けて送ってください",
    inviteInstagramRetry: "インスタを開けませんでした。もう一度押すと共有メニューが開きます",
    inviteShareMore: "その他",
    inviteMessage: "🎄「{name}」に招待します",
    inviteKakaoFallback: "リンクをコピーしました。カカオトークに貼り付けて送ってください",
    inviteShareFailed: "共有できませんでした。リンクをコピーして送ってください",
    logout: "ログアウト",
    skyMode: "時間帯",
    skyDay: "昼",
    skyNight: "夜",
    language: "言語",
    appComingSoon: "アプリは近日公開予定です",
    instagram: "公式Instagram",
    newsTitle: "お知らせ",
    newsNew: "NEW",
    newsSeeAll: "すべて見る",
    newsTabAll: "すべて",
    newsTabUpdate: "アップデート",
    newsTabEvent: "イベント",
    newsTabFix: "不具合",
    newsBackToList: "一覧",
    newsEmpty: "まだお知らせはありません",
    newsGuideHere: "ここ！",
    newsUnread: "新しいお知らせがあります",
    devLevel: "進み具合",
    decorLevelUpTitle: "飾りつけ{n}%達成！",
    decorNewLabel: "新しい飾り",
    decorOrnamentAdded: "新しい飾りがつきました！",
    revisitOrnament: "留守の間に新しい飾りがつきました",
    revisitOrnamentMore: "他{n}つ",
    revisitUnlock: "手紙を開けられるようになりました！",
    newVillagePrompt: "他の友達とも村を作ってみる？",
    newVillagePromptCta: "村を作る",
    decorNames: [
      "街灯のイルミネーション",
      "ツリーの飾り",
      "ツリーのイルミネーション",
      "ツリーの飾りが増える",
      "プレゼントを積んだ汽車・飾りに模様",
      "ツリーの飾りがいっぱいに",
      "ルドルフのそり",
      "オーナメントがグレードアップ",
      "金色のイルミネーション",
      "大きな星と花火・飾りが完成",
    ],
    letterTo: "{name}さんへ",
    letterFrom: "{name}より",
    letterInputPlaceholder: "今年「ありがとう」と思ったことを書いてみませんか？",
    letterLockNote: "この手紙は12月25日に開封できます",
    letterSend: "ポストに入れる",
    letterEdit: "書き直す",
    letterSent: "手紙をポストに入れました。12月25日に届きます",
    letterEdited: "手紙を書き直しました",
    letterTooLong: "{max}文字以内で入力してください",
    lettersClosed: "今年のポストの受付は終了しました",
    letterPaper: "デザイン",
    paperPlain: "ボタニカル",
    paperSnow: "ガーランド",
    paperTree: "リース",
    paperKnit: "ニット",
    paperCandy: "タータン",
    premiumPaperNames: {
      santa: "サンタの夜空", musicbox: "オルゴールツリー", snowglobe: "スノードーム", fireplace: "暖炉の夜", wreath: "金箔リース",
      gingerbread: "ジンジャーブレッド", candycane: "キャンディケイン", snowman: "雪だるま", reindeer: "トナカイ", presents: "プレゼント",
      auroraforest: "オーロラの森", ornaments: "オーナメント", poinsettia: "ポインセチア", bells: "ジングルベル", cocoa: "ホットココア",
      polarbear: "シロクマ", crystal: "雪の結晶", candles: "聖夜のキャンドル", penguin: "ペンギンの冬", lights: "イルミネーション",
    },
    paperUnlockButton: "{price}で全て解放",
    paperPrice: "150円",
    paperComingSoon: "Coming soon",
    promoEnter: "コードを入力",
    promoPlaceholder: "コード",
    promoApply: "適用",
    promoInvalid: "無効なコードです",
    promoExpired: "期限切れのコードです",
    promoSoldOut: "定員に達しました",
    promoFailed: "もう一度お試しください",
    paperRowNext: "次の便箋",
    paperRowPrev: "前の便箋",
    paperUnlocked: "限定便箋が使えるようになりました",
    paperBuyFailed: "決済を開始できませんでした。もう一度お試しください",
    letterPaperLocked: "限定便箋を解放してから送ってください",
    letterDraftRestored: "下書きを復元しました",
    letterDraftDiscard: "最初から書く",
    letterDraftSaved: "下書きを保存しました",
    letterSending: "手紙をポストに入れています…",
    letterboxReceived: "届いた手紙",
    letterboxSent: "送った手紙",
    letterLocked: "秘密の手紙",
    letterLockedUntil: "12月25日に開封できます（あと{n}日）",
    letterReadTitle: "{name}さんからの手紙",
    letterUnread: "未開封",
    letterTapToOpen: "タップして開封",
    letterOpenHint: "タップするとすぐに開きます",
    letterSealHint: "封蝋を押して開ける",
    letterboxEmptyReceived: "まだ手紙は届いていません",
    letterboxEmptySent: "まだ手紙を送っていません。友達の家のポストに、最初の1通を入れてみませんか？",
    letterEditedMark: "編集済み",
    edit: "編集",
    letterDelete: "削除",
    letterDeleteConfirm: "この手紙を削除しますか？",
    letterDeleted: "手紙を削除しました",
    cancel: "キャンセル",
    partHair: "髪型",
    partTop: "トップス",
    partBottom: "ボトムス",
    partScarf: "マフラー",
    partGloves: "手袋",
    partShoes: "靴",
    partNone: "なし",
    partPet: "ペット",
    petNames: { dog: "子犬", cat: "子猫", rabbit: "うさぎ", penguin: "ペンギン", reindeer: "子トナカイ" },
    petComingSoon: "Coming soon",
    customizeConfirm: "決定",
    customizeSaved: "着替えました",
    characterBase: "キャラクター",
    baseGirl: "女の子",
    baseBoy: "男の子",
    partShape: "形",
    partColor: "色",
    hairColorNames: {
      brown: "ブラウン",
      chocolate: "ダークブラウン",
      black: "黒髪",
      blonde: "金髪",
      orange: "オレンジ",
      wine: "ワインレッド",
      pink: "ピンク",
      purple: "ラベンダー",
      sky: "水色",
      silver: "シルバー",
    },
    shapeNames: {
      wavy: "ロングヘア",
      wavy_bun: "お団子ヘア",
      wavy_bob: "ボブ",
      spiky: "ショートヘア",
      cardigan: "カーディガン",
      sweater: "ニットセーター",
      puffer: "ダウンジャケット",
      hoodie: "パーカー",
      santa: "サンタ服",
      skirt: "プリーツスカート",
      shorts: "ショートパンツ",
      pants: "ロングパンツ",
      mitten: "ミトン",
      knit: "ニット手袋",
      muffler: "マフラー",
      loafer: "ローファー",
      boots: "ファーブーツ",
      sneaker: "スニーカー",
    },
    colorNames: {
      red: "赤",
      pink: "ピンク",
      yellow: "黄色",
      green: "緑",
      sky: "水色",
      navy: "紺",
      purple: "紫",
      brown: "茶色",
      cream: "クリーム",
      black: "黒",
    },
    ornamentEditTitle: "飾りを変更",
    ornamentEditButton: "この飾りに決定",
    ornamentEdited: "飾りを変更しました",
    ornamentPickTitles: ["模様", "飾り", "仕上げ"],
    ornamentLockedAt: "村の達成率{n}%で解放",
    ornamentStage: "レベル{n}",
    ornamentShuffle: "おまかせ",
    ornamentOptionNames: {
      bauble: [["水玉模様", "しましま"], ["金の星模様", "雪の花模様"], ["タータンチェック", "北欧ニット模様"]],
      yellow_bell: [["太い横ライン", "縦縞"], ["リボン", "もみの枝と実"], ["下げた金の星", "下げた金の玉"]],
      stocking: [["しましま", "水玉模様"], ["キャンディとプレゼント", "熊のぬいぐるみ"], ["金の星", "金の玉と金の縁"]],
      candy_cane: [["クロスした2本", "ハートの2本"], ["リボン", "もみの枝と実"], ["金の星", "金の玉"]],
      snowflake: [["枝付きの結晶", "六角の結晶"], ["宝石の先", "星の先"], ["金の星", "金のビーズ"]],
      cookie: [["ボタンとほっぺ", "アイシングの波"], ["サンタの服", "女の子の服", "冬の服"], ["星のステッキ", "金のプレゼント"]],
    },
    ornamentShape: "形",
    ornamentColor: "色",
    ornamentFailed: "変更に失敗しました。もう一度お試しください",
    ornamentKindNames: {
      bauble: "ボール",
      yellow_bell: "ベル",
      stocking: "靴下",
      candy_cane: "キャンディケイン",
      snowflake: "雪の結晶",
      cookie: "クッキー",
    },
    loginWithLine: "LINEではじめる",
    loginWithKakao: "カカオではじめる",
    loginWithGoogle: "Googleではじめる",
    startCta: "今すぐ村を作る",
    landingDaysLeft: "12/25まで あと{days}日",
    landingDaysLeftOne: "12/25まで あと1日",
    loginLink: "ログイン",
    haveAccount: "アカウントをお持ちの方は",
    landingScenes: ["大切な人のポストに手紙を入れると", "ツリーと家が華やかに", "友達や恋人と作る、クリスマスの村"],
    otherLoginMethods: "他の方法でログイン",
    continueWithLine: "LINEで続ける",
    continueWithGoogle: "Googleで続ける",
    otherContinueMethods: "他の方法で続ける",
    homeSceneBubble: "村で待ってるね！",
    inviteBubble: "「{name}」で待ってるね！",
    startLoginTitle: "ログインして村へ",
    startBack: "戻る",
    googleInAppHint: "アプリ内ではGoogleログインが使えません。画面の「…」からブラウザで開いてください",
    googleInAppCopy: "リンクをコピー",
    googleInAppCopied: "コピーしました",
    invitedTo: "「{name}」に招待されました",
    inviteResidentLogin: "既にこの村の住人の方は",
    howToOpen: "使い方",
    howToTitle: "How's your Christmas の使い方",
    howToStep1Title: "友達を村に招待する",
    howToStep1Desc: "メニューの招待リンクを送ると、友達の家が村に建ちます",
    howToStep2Title: "ポストに手紙を入れる",
    howToStep2Desc: "友達の家の前のポストで手紙を書きます",
    howToStep3Title: "ツリーと家を飾る",
    howToStep3Desc: "手紙が集まる程、大きなツリーに飾りが増え、受け取った人の家も飾られます",
    howToStep4Title: "飾りを好きなデザインに変える",
    howToStep4Desc: "飾りをタップすると形や色を変えられます",
    howToStart: "はじめる",
    howToNext: "次へ",
    howToBack: "戻る",
    howToInvite: "友達を招待する",
    howToInviteCouple: "恋人を招待する",
    howToLater: "あとで",
    howToStepOf: "ステップ {n}/{total}",
    loginCancelled: "ログインをキャンセルしました",
    loginFailed: "ログインに失敗しました。もう一度お試しください",
    loginStateMismatch: "ログイン中にエラーが発生しました。最初からやり直してください",
    loginConfigError: "現在ログインできません。しばらくしてから再度お試しください",
    notResidentNotice: "この村には住民しか入れません。招待リンクから参加してください",
    saveFailed: "保存に失敗しました。もう一度お試しください",
    nickname: "ニックネーム",
    nicknameTitle: "この村で使う名前",
    nicknameLabel: "この村で使うニックネーム",
    nicknameDesc: "友達に見える名前です",
    nicknamePlaceholder: "ニックネームを入力",
    nicknameTooLong: "{max}文字以内で入力してください",
    nicknameConfirm: "決定",
    nicknameSaved: "ニックネームを保存しました",
    villageRename: "村の名前",
    villageRenameTitle: "村の名前を変える",
    villageDelete: "村を削除",
    villageDeleteTitle: "村を削除しますか？",
    villageDeleteWarning: "ほかの住民の許可はもらいましたか？",
    villageDeleteDesc: "削除すると「{village}」の手紙・飾り・家が住民全員の画面から消え、元に戻せません。",
    villageDeleteAgree: "はい、ほかの住民の許可をもらいました",
    villageDeleteConfirm: "削除する",
    villageDeleteFailed: "削除できませんでした。もう一度お試しください",
    villageDeleted: "村を削除しました",
    accountDelete: "アカウント削除",
    accountDeleteTitle: "アカウントを削除しますか？",
    accountDeleteWarning: "削除すると元に戻せません",
    accountDeleteDesc: "キャラクター・送った手紙・届いた手紙がすべて消えます。自分が作った村は、ほかの住民がいれば最初に入った住民に引き継がれます。",
    accountDeleteAgree: "はい、すべて消えることを理解しました",
    accountDeleteConfirm: "アカウントを削除する",
    accountDeleteFailed: "削除できませんでした。もう一度お試しください",
    inviteSignedInAs: "{provider}アカウントで参加します",
    inviteSwitchAccount: "別のアカウントで参加する",
    providerKakao: "カカオ",
    villageRenameConfirm: "この名前にする",
    villageRenamed: "村の名前を変えました",
    villageRenamedBy: "{name}さんが村の名前を「{village}」に変えました",
    letterSaveFailed: "手紙をポストに入れられませんでした。書いた内容は残っているので、もう一度お試しください",
    letterDeleteFailed: "削除に失敗しました。しばらくしてから再度お試しください",
    letterAlreadySent: "この友達にはもう手紙を送っています。手紙箱で書き直せます",
    createVillageFailed: "村の作成に失敗しました。もう一度お試しください",
    creatingVillage: "村を作っています…",
    draftHasVillageTitle: "もう村があります",
    draftGoMyVillage: "自分の村へ",
    draftMakeNew: "新しく作る",
    inviteInvalidTitle: "この招待リンクは使えません",
    inviteInvalidDesc: "リンクが間違っているか、村が削除された可能性があります。招待してくれた人に確認してください",
    inviteCoupleFull: "この村はふたりだけの村で、もう満員です",
    inviteVillageFull: "{max}人が揃って、空き家がありません",
    inviteJoinFailed: "村に参加できませんでした。もう一度お試しください",
    backToStart: "トップへ戻る",
    inviteLandingTitle: "村への招待が届きました",
    inviteEnter: "この村に参加する",
    createVillageTitle: "村を作る",
    createVillageQuestion: "誰と\n村を作りますか？",
    kindFriendsCard: "友達と",
    kindCoupleCard: "恋人と",
    autoVillageName: "{name}さんの村",
    autoVillageNameFallback: "みんなの村",
    villageNameLabel: "村の名前",
    villageNamePlaceholder: "例：大学の同期",
    villageNameTooLong: "{max}文字以内で入力してください",
    villageKindLabel: "村の種類",
    kindFriends: "友達の村",
    kindFriendsDesc: "皆で手紙を送り、ツリーと家を飾る",
    kindCouple: "カップルの村",
    kindCoupleDesc: "二人で質問と手紙を",
    villageCapacityLabel: "定員",
    villageCapacityUnit: "人",
    villageCapacityMinus: "1人減らす",
    villageCapacityPlus: "1人増やす",
    createVillageButton: "村を作る",
    villageCreated: "村ができました！",
    inviteLinkLabel: "招待リンク",
    goCustomize: "キャラクターを着せ替える",
    villages: "村一覧",
    villageCurrent: "表示中",
    villageResidentCount: "{n}人",
    villageResidentCapacity: "{n}人 / 定員{c}人",
    villageMyName: "ニックネーム：{name}",
    villageNew: "新しい村を作る",
    villageGoHere: "この村へ行く",
    villageStayingHere: "今この村にいます",
    villageSlideOf: "{i} / {n}",
    villageDecorLevel: "ツリーの飾り {l}/10段階",
    villagePrev: "前の村",
    villageNext: "次の村",
    villageGoToSlide: "{i}番目へ",
    villageListError: "村一覧を読み込めませんでした",
    villageRetry: "再読み込み",
    villageBack: "村に戻る",
    villageDemoNotice: "お試しの村からは、他の村へ移動できません",
    coupleQuestions: [
      { q: "相手がご機嫌なときに出るクセは何ですか？" },
      { q: "相手が眠いときにする行動を一つ教えてください" },
      { q: "相手がよく使う口癖は何ですか？" },
      { q: "相手が写真を撮るとき、必ずするポーズは？" },
      { q: "相手がすねたときに出るサインは何ですか？" },
      { q: "相手が美味しいものを食べるときにする行動は？" },
      { q: "相手を笑わせる、私だけの方法は何ですか？" },
      { q: "クリスマスの写真を撮るなら？", a: "人が多くても有名な大きいツリーの前", b: "誰もいない近所の小さなツリーの前" },
      { q: "クリスマスケーキは？", a: "いちごの生クリーム", b: "チョコ" },
      { q: "雪の日は？", a: "外に出て遊ぶ", b: "窓の外を見ながらお家でのんびり" },
      { q: "遠くからでも相手だとわかる、私だけのポイントは何ですか？" },
      { q: "相手と必ず一緒にやりたいことを一つ教えてください" },
      { q: "最初は知らなかったけど、知ってからもっと好きになった相手の一面は何ですか？" },
      { q: "相手といるときだけ出る、私の姿があるとしたら？" },
      { q: "相手が言った言葉で、今も心に残っている一言は？" },
      { q: "相手が一番かっこよく見えた瞬間はいつですか？ そのとき相手は何をしていましたか？" },
      { q: "相手がつらいとき、私にだけ見せる姿があるとしたら？" },
      { q: "相手について、私だけが知っていると自信があることを一つ" },
      { q: "今年、相手のおかげで笑った小さな瞬間を一つ書いてください" },
      { q: "「私だけが知っている相手のトリセツ」を書いてください（例：お腹が空くと口数が減ります）" },
      { q: "相手の名前の前に付けるあだ名を付けてください（例：寝言の〇〇）" },
      { q: "クリスマスプレゼントは？", a: "欲しい物を先に伝えてもらう", b: "開けるまで分からないサプライズ" },
      { q: "付き合う前、一番よくしていたアピールは？" },
    ],
    coupleTitle: "ふたりの質問カード",
    coupleIntro: "{name}さんのことを思い浮かべて、一つずつ答えてみてください",
    coupleStep: "質問 {n}",
    coupleLetterLabel: "最後の手紙",
    coupleChoiceMe: "自分の答え",
    coupleChoiceGuess: "{name}さんならどっち？",
    couplePlaceholder: "ここに書いてください",
    coupleLockNote: "回答は12月25日に相手に公開されます",
    coupleSaveNext: "封筒に入れる",
    coupleSaveEdit: "変更を保存",
    coupleSaveFailed: "保存に失敗しました。もう一度お試しください",
    coupleLetterStep: "最後に、{name}さんへ手紙を書きましょう",
    coupleLetterButton: "手紙を書く",
    coupleLetterEdit: "手紙を直す",
    coupleLetterLocked: "あと{n}問答えると、手紙が書けます",
    coupleResultsTitle: "ふたりの答え",
    coupleResultsOpen: "ふたりの答えを見る",
    coupleMe: "私",
    coupleGuessRight: "正解！",
    coupleGuessWrong: "惜しい！",
    coupleNoAnswer: "未回答",
    coupleMailboxPrompt: "質問カード {done}/{total}",
    coupleSealing: "答えを封筒に入れています",
    coupleSealed: "答えを封筒に入れました。次の質問は{name}さんのポストから続けて書けます",
    coupleAnswerChoicePreview: "自分：{me} · 予想：{guess}",
    coupleEmptySent: "まだ何も送っていません。{name}さんの家のポストで質問に答えてみませんか？",
    coupleHowToTitle: "カップルの村の使い方",
    coupleHowToStep1Title: "恋人を村に招待する",
    coupleHowToStep1Desc: "メニューの招待リンクを送ると、ふたりだけの村ができます。カップルの村は2人専用です",
    coupleHowToStep2Title: "質問に一つずつ答える",
    coupleHowToStep2Desc: "相手の家の前のポストを押すと質問カードが開きます。相手を思い浮かべて一つずつ答えてみてください。自分のポストでは送った答えと届いた手紙を見られます",
    coupleHowToStep3Title: "最後に手紙、そして12月25日",
    coupleHowToStep3Desc: "質問に全部答えたら、最後に手紙を書きます。答えと手紙が増える程ツリーが飾られ、手紙を受け取ると家も飾られます。12月25日に二人の答えを一緒に開けます",
    coupleHowToStep4Title: "飾りをふたり好みのデザインに",
    coupleHowToStep4Desc: "飾りをタップすると形や色を変えられます",
    guestPageTitle: "{name}さんに手紙を書いてください",
    guestPageDesc: "手紙が集まるほど、{name}さんの家が飾られていきます。手紙は12月25日に開きます",
    guestNameLabel: "あなたの名前",
    guestNamePlaceholder: "相手に表示される名前",
    guestStart: "手紙を書く",
    guestSentTitle: "{name}さんのポストに手紙が届きました！",
    guestHouseLevel: "{name}さんの家 Lv.{lv}",
    guestLevelNames: ["ふつうの家", "ウッドデッキのある家", "イルミネーションが輝く家", "小人が遊びに来た家", "2階建てになった家", "金の星の小屋"],
    guestLevelShortNames: ["ウッドデッキ", "イルミ", "小人", "2階建て", "金の星"],
    guestMakeOwn: "わたしも村をつくる",
    guestInvalidTitle: "このリンクは使えません",
    guestInvalidDesc: "リンクが間違っているか、相手が村を出たようです",
    guestClosedTitle: "手紙の受付は終わりました",
    guestClosedDesc: "12月25日になったので、もう手紙を送れません",
    guestTooMany: "少し時間をおいてからもう一度送ってください",
    guestSendFailed: "送れませんでした。もう一度お試しください",
    guestShareTitle: "{name}さんに手紙を書いてください",
    guestShareDesc: "手紙が届くたびに{name}さんの家がクリスマスの飾りでにぎやかになります",
    storyShare: "家をレベルアップ",
    storyLettersLeft: "あと{n}通！",
    storyIconStory: "ストーリー",
    storyIconMore: "その他",
    storyStickerHint: "ストーリーはリンクスタンプで貼ってください",
    storyCopy: "コピー",
    storyShareDesc: "村の外の友だちからも、手紙をもらおう",
    storySaveImage: "画像を保存",
    storyLineButton: "LINEで送る",
    storyLinkCopied: "リンクをコピーしました",
    storyShareUnsupported: "このブラウザでは直接シェアできません。画像を保存して、リンクをコピーしてください",
    storyLoadFailed: "リンクを作成できませんでした。もう一度お試しください",
    storyDemo: "練習用の村ではリンクは発行されません",
    storyImageHeadline: "クリスマスの手紙",
    storyImageSub: "ログインなしで、1分で書けます",
    storyImageSticker: "タップして手紙を書く",
    guestLettersTitle: "村の外から届いた手紙",
    guestLettersCount: "{n}通",
    guestLettersLocked: "12月25日に開けます",
    guestLevelUpMine: "手紙が届いて、わたしの家がLv.{lv}になりました！",
    guestLevelUpOther: "{name}さんの家がLv.{lv}になりました！",
  },
  ko: {
    appName: "How's your Christmas",
    tagline: "편지가 도착할 때마다 트리와 집이 꾸며져요",
    close: "닫기",
    myHouse: "내 집",
    myHouseProgressLabel: "받은 편지 {n}통, {next}통이면 다음 장식. 눌러서 스토리로 편지 받기",
    myHouseDoneLabel: "내 집 장식 완성! 눌러서 스토리로 자랑하기",
    villageLoading: "마을에 쌓인 눈 치우는 중…",
    mailboxLabel: "{name}님의 우체통",
    mailboxSent: "보냄",
    openLetterboxPrompt: "편지함 보기",
    ddayLabel: "D-{n}",
    merryChristmas: "Merry Christmas",
    errorPageTitle: "화면을 불러오지 못했어요",
    errorPageReload: "다시 불러오기",
    errorPageBack: "뒤로",
    untilChristmas: "크리스마스까지",
    progressAria: "진행률",
    gaugeTitle: "장식 모으기",
    gaugeHint: "눌러서 위치 보기",
    gaugeLocked: "아직",
    gaugeSecret: "무엇이 달릴지는 비밀이에요",
    gaugeStampCount: "도장 {n} / 10",
    gaugeNextIn: "다음 도장까지 {n}%",
    gaugeSoon: "곧!",
    gaugeComplete: "도장을 모두 모았어요!",
    capacityMenu: "마을 정원",
    capacityMenuValue: "{c}명 중 {n}명",
    capacityTitle: "몇 명이 함께하나요?",
    capacityLetters: "트리 완성에 필요한 편지",
    capacityLettersValue: "{n}통",
    capacityPeopleValue: "{n}명",
    capacityResidents: "지금 들어온 사람",
    capacityExplain: "정원 모두가 서로에게 편지를 한 통씩 보내면 트리가 완성돼요",
    capacityWhenUp: "달린 장식이 조금 빠질 수 있어요",
    capacityCreatorOnly: "정원은 마을을 만든 사람만 바꿀 수 있어요",
    capacitySave: "저장하기",
    capacityNextInvite: "친구 초대하기",
    capacityLaterHint: "잘 모르겠으면 3명이면 충분해요",
    capacitySaved: "정원을 {n}명으로 바꿨어요",
    capacityFailed: "정원을 바꾸지 못했어요. 다시 시도해 주세요",
    tapHint: "가고 싶은 곳을 누르면 걸어가요",
    treeView: "트리 전체 보기",
    backToVillage: "마을로 돌아가기",
    letterbox: "편지함",
    customize: "꾸미기",
    invite: "초대",
    menu: "메뉴",
    emote: "감정표현",
    emoteNames: { hello: "안녕", like: "좋아", party: "축하해", cold: "추워", wow: "놀람" },
    greetName: "{name}님",
    greetSub: "하이파이브 해요!",
    greetAccept: "하이파이브",
    greetBanner: "하이파이브 성공!",
    greetBanner3: "셋이서 하이파이브 성공!",
    greetBanner4: "넷이서 하이파이브 성공!",
    greetMe: "나",
    writeLetterTitle: "{name}님께 편지 쓰기",
    inviteCopied: "초대 링크를 복사했어요.",
    inviteCopyFailed: "복사하지 못했어요. 링크를 길게 눌러 복사해 주세요",
    inviteCopyButton: "링크 복사",
    inviteShareKakao: "카카오톡으로 보내기",
    inviteShareLine: "LINE으로 보내기",
    inviteShareInstagram: "인스타 DM으로 보내기",
    inviteInstagramCopied: "링크를 복사했어요. 인스타 DM에 붙여 넣어 보내 주세요",
    inviteInstagramRetry: "인스타를 열지 못했어요. 한 번 더 누르면 공유 창이 열려요",
    inviteShareMore: "다른 앱",
    inviteMessage: "🎄 '{name}' 마을에 초대합니다",
    inviteKakaoFallback: "링크를 복사했어요. 카카오톡에 붙여 넣어 보내 주세요",
    inviteShareFailed: "공유하지 못했어요. 링크를 복사해서 보내 주세요",
    logout: "로그아웃",
    skyMode: "시간대",
    skyDay: "낮",
    skyNight: "밤",
    language: "언어",
    appComingSoon: "앱으로 출시 예정",
    instagram: "공식 인스타그램",
    newsTitle: "소식",
    newsNew: "NEW",
    newsSeeAll: "모두 보기",
    newsTabAll: "전체",
    newsTabUpdate: "업데이트",
    newsTabEvent: "이벤트",
    newsTabFix: "오류 수정",
    newsBackToList: "목록",
    newsEmpty: "아직 소식이 없어요",
    newsGuideHere: "여기!",
    newsUnread: "새 소식이 있어요",
    devLevel: "진행률",
    decorLevelUpTitle: "{n}% 달성!",
    decorNewLabel: "새 장식",
    decorOrnamentAdded: "장식이 추가되었습니다.",
    revisitOrnament: "새로운 장식이 달렸어요",
    revisitOrnamentMore: "외 {n}개",
    revisitUnlock: "이제 편지를 열어 볼 수 있어요!",
    newVillagePrompt: "다른 친구들과도 마을을 만들어 볼까요?",
    newVillagePromptCta: "마을 만들기",
    decorNames: [
      "가로등 전구 줄",
      "트리 장식",
      "트리 전구 줄",
      "트리 장식 더 달기",
      "선물 기차 · 장식 무늬",
      "트리 장식 가득",
      "루돌프 썰매",
      "오너먼트 업그레이드",
      "금빛 전구 줄",
      "대왕별과 폭죽 · 장식 완성",
    ],
    letterTo: "{name}님께",
    letterFrom: "{name} 드림",
    letterInputPlaceholder: "올해 고마웠던 일부터 적어 봐도 좋아요",
    letterLockNote: "이 편지는 12월 25일에 열려요",
    letterSend: "우체통에 넣기",
    letterEdit: "고치기",
    letterSent: "편지를 넣었어요. 12월 25일에 배달돼요",
    letterEdited: "편지를 고쳤어요",
    letterTooLong: "{max}자까지 쓸 수 있어요",
    lettersClosed: "올해 우체통은 문을 닫았어요",
    letterPaper: "편지지",
    paperPlain: "보태니컬",
    paperSnow: "가랜드",
    paperTree: "리스",
    paperKnit: "니트",
    paperCandy: "타탄",
    premiumPaperNames: {
      santa: "산타의 밤하늘", musicbox: "오르골 트리", snowglobe: "스노우볼", fireplace: "벽난로의 밤", wreath: "금박 리스",
      gingerbread: "진저브레드", candycane: "캔디케인", snowman: "눈사람", reindeer: "순록", presents: "선물 상자",
      auroraforest: "오로라 숲", ornaments: "오너먼트", poinsettia: "포인세티아", bells: "징글벨", cocoa: "핫초코",
      polarbear: "북극곰", crystal: "눈 결정", candles: "성탄 촛불", penguin: "펭귄의 겨울", lights: "일루미네이션",
    },
    paperUnlockButton: "{price}에 전체 잠금 해제",
    paperPrice: "1,500원",
    paperComingSoon: "Coming soon",
    promoEnter: "코드 입력",
    promoPlaceholder: "코드",
    promoApply: "적용",
    promoInvalid: "없는 코드예요",
    promoExpired: "기한이 지난 코드예요",
    promoSoldOut: "선착순이 마감됐어요",
    promoFailed: "다시 시도해 주세요",
    paperRowNext: "다음 편지지",
    paperRowPrev: "이전 편지지",
    paperUnlocked: "한정 편지지를 쓸 수 있게 됐어요",
    paperBuyFailed: "결제를 시작하지 못했어요. 다시 시도해 주세요",
    letterPaperLocked: "한정 편지지를 연 뒤에 보내 주세요",
    letterDraftRestored: "쓰던 편지를 불러왔어요",
    letterDraftDiscard: "처음부터",
    letterDraftSaved: "쓰던 편지를 저장해 뒀어요",
    letterSending: "편지를 우체통에 넣는 중…",
    letterboxReceived: "받은 편지",
    letterboxSent: "보낸 편지",
    letterLocked: "잠긴 편지",
    letterLockedUntil: "12월 25일에 열려요 (D-{n})",
    letterReadTitle: "{name}의 편지",
    letterUnread: "안 읽음",
    letterTapToOpen: "눌러서 열어 보세요",
    letterOpenHint: "누르면 바로 열려요",
    letterSealHint: "봉인을 눌러 열어 보세요",
    letterboxEmptyReceived: "아직 받은 편지가 없어요",
    letterboxEmptySent: "아직 보낸 편지가 없어요. 친구 집 앞 우체통에 첫 편지를 넣어 볼까요?",
    letterEditedMark: "수정됨",
    edit: "수정",
    letterDelete: "삭제",
    letterDeleteConfirm: "이 편지를 지울까요?",
    letterDeleted: "편지를 지웠어요",
    cancel: "취소",
    partHair: "머리",
    partTop: "상의",
    partBottom: "하의",
    partScarf: "목도리",
    partGloves: "장갑",
    partShoes: "신발",
    partNone: "없음",
    partPet: "펫",
    petNames: { dog: "강아지", cat: "고양이", rabbit: "토끼", penguin: "펭귄", reindeer: "아기 순록" },
    petComingSoon: "Coming soon",
    customizeConfirm: "확인",
    customizeSaved: "옷을 갈아입었어요",
    characterBase: "캐릭터",
    baseGirl: "여자",
    baseBoy: "남자",
    partShape: "모양",
    partColor: "색",
    hairColorNames: {
      brown: "갈색",
      chocolate: "진갈색",
      black: "검정",
      blonde: "금발",
      orange: "주황",
      wine: "와인",
      pink: "분홍",
      purple: "보라",
      sky: "하늘",
      silver: "은색",
    },
    shapeNames: {
      wavy: "물결 긴 머리",
      wavy_bun: "똥머리",
      wavy_bob: "단발",
      spiky: "짧은 머리",
      cardigan: "가디건",
      sweater: "니트 스웨터",
      puffer: "패딩 점퍼",
      hoodie: "후드티",
      santa: "산타 옷",
      skirt: "주름치마",
      shorts: "반바지",
      pants: "긴바지",
      mitten: "털 벙어리장갑",
      knit: "니트 장갑",
      muffler: "목도리",
      loafer: "구두",
      boots: "털 부츠",
      sneaker: "운동화",
    },
    colorNames: {
      red: "빨강",
      pink: "분홍",
      yellow: "노랑",
      green: "초록",
      sky: "하늘",
      navy: "남색",
      purple: "보라",
      brown: "갈색",
      cream: "크림",
      black: "검정",
    },
    ornamentEditTitle: "장식 바꾸기",
    ornamentEditButton: "이 장식으로 바꾸기",
    ornamentEdited: "장식을 바꿨어요",
    ornamentPickTitles: ["무늬", "꾸미기", "마무리"],
    ornamentLockedAt: "마을이 {n}%가 되면 열려요",
    ornamentStage: "{n}단계",
    ornamentShuffle: "아무거나 골라 주기",
    ornamentOptionNames: {
      bauble: [["물방울 무늬", "줄무늬"], ["금별 무늬", "눈꽃 무늬"], ["타탄 체크", "북유럽 뜨개 무늬"]],
      yellow_bell: [["넓은 가로 띠", "세로 줄무늬"], ["리본", "솔가지와 열매"], ["매단 금색 별", "매단 금 방울"]],
      stocking: [["줄무늬", "물방울 무늬"], ["사탕과 선물", "곰 인형"], ["금색 별", "금 방울과 금 테두리"]],
      candy_cane: [["엇갈린 두 자루", "하트 두 자루"], ["리본", "솔가지와 열매"], ["금색 별", "금 방울"]],
      snowflake: [["곁가지 눈꽃", "육각 눈꽃"], ["보석 끝", "별 끝"], ["금색 별", "금 구슬"]],
      cookie: [["단추와 볼 터치", "아이싱 물결"], ["산타 옷", "소녀 옷", "겨울옷"], ["별 지팡이", "금색 선물"]],
    },
    ornamentShape: "모양",
    ornamentColor: "색",
    ornamentFailed: "잘 안 됐어요. 다시 시도해 주세요",
    ornamentKindNames: {
      bauble: "방울",
      yellow_bell: "종",
      stocking: "양말",
      candy_cane: "지팡이 사탕",
      snowflake: "눈송이",
      cookie: "쿠키",
    },
    loginWithLine: "LINE으로 시작하기",
    loginWithKakao: "카카오로 시작하기",
    loginWithGoogle: "Google로 시작하기",
    startCta: "지금 바로 마을 만들기",
    landingDaysLeft: "12/25까지 {days}일 남았어요",
    landingDaysLeftOne: "12/25까지 1일 남았어요",
    loginLink: "로그인",
    haveAccount: "이미 계정이 있다면",
    landingScenes: ["소중한 사람 우체통에 편지를 넣으면", "트리와 집이 화려해져요", "친구·연인과 만드는 크리스마스 마을"],
    otherLoginMethods: "다른 방법으로 로그인",
    continueWithLine: "LINE으로 계속하기",
    continueWithGoogle: "Google로 계속하기",
    otherContinueMethods: "다른 방법으로 계속하기",
    homeSceneBubble: "마을에서 기다리고 있을게!",
    inviteBubble: "{name}에서 기다리고 있을게!",
    startLoginTitle: "로그인하고 마을로",
    startBack: "뒤로",
    googleInAppHint: "앱 안에서는 Google 로그인을 쓸 수 없어요. 화면의 「…」에서 브라우저로 열어 주세요",
    googleInAppCopy: "링크 복사",
    googleInAppCopied: "복사했어요",
    invitedTo: "{name} 마을에서 초대가 왔어요",
    inviteResidentLogin: "이미 이 마을 주민이라면",
    howToOpen: "이용 방법",
    howToTitle: "How's your Christmas 이용 방법",
    howToStep1Title: "친구를 마을에 초대하기",
    howToStep1Desc: "메뉴에서 초대 링크를 보내면 마을에 친구 집이 생겨요",
    howToStep2Title: "우체통에 편지 넣기",
    howToStep2Desc: "친구 집 앞 우체통에서 편지를 써요",
    howToStep3Title: "트리와 집 꾸미기",
    howToStep3Desc: "편지가 모일수록 대왕 트리에 장식이 늘고, 받은 사람의 집도 꾸며져요",
    howToStep4Title: "장식을 내 마음대로 꾸미기",
    howToStep4Desc: "장식을 누르면 모양과 색을 바꿀 수 있어요",
    howToStart: "시작하기",
    howToNext: "다음",
    howToBack: "이전",
    howToInvite: "친구 초대하기",
    howToInviteCouple: "연인 초대하기",
    howToLater: "나중에",
    howToStepOf: "{total}단계 중 {n}단계",
    loginCancelled: "로그인을 취소했어요",
    loginFailed: "로그인하지 못했어요. 다시 시도해 주세요",
    loginStateMismatch: "로그인 확인에 실패했어요. 다시 시도해 주세요",
    loginConfigError: "로그인 설정에 문제가 있어요. 잠시 뒤 다시 시도해 주세요",
    notResidentNotice: "이 마을은 주민만 들어갈 수 있어요. 초대 링크로 들어와 주세요",
    saveFailed: "저장하지 못했어요. 다시 시도해 주세요",
    nickname: "닉네임",
    nicknameTitle: "이 마을에서 쓸 닉네임",
    nicknameLabel: "이 마을에서 쓸 닉네임",
    nicknameDesc: "친구들에게 보이는 이름이에요",
    nicknamePlaceholder: "닉네임을 입력해 주세요",
    nicknameTooLong: "{max}자 이내로 입력해 주세요",
    nicknameConfirm: "이 이름으로 할게요",
    nicknameSaved: "닉네임을 저장했어요",
    villageRename: "마을 이름",
    villageRenameTitle: "마을 이름 바꾸기",
    villageDelete: "마을 삭제",
    villageDeleteTitle: "마을을 삭제할까요?",
    villageDeleteWarning: "다른 주민들에게 허락을 받았나요?",
    villageDeleteDesc: "삭제하면 「{village}」의 편지·장식·집이 모든 주민의 화면에서 사라지고, 되돌릴 수 없어요.",
    villageDeleteAgree: "네, 다른 주민들에게 허락을 받았어요",
    villageDeleteConfirm: "삭제하기",
    villageDeleteFailed: "삭제하지 못했어요. 다시 시도해 주세요",
    villageDeleted: "마을을 삭제했어요",
    accountDelete: "계정 삭제",
    accountDeleteTitle: "계정을 삭제할까요?",
    accountDeleteWarning: "삭제하면 되돌릴 수 없어요",
    accountDeleteDesc: "캐릭터·보낸 편지·받은 편지가 모두 사라져요. 내가 만든 마을은 다른 주민이 있으면 가장 먼저 들어온 주민에게 넘어가요.",
    accountDeleteAgree: "네, 모두 사라진다는 걸 이해했어요",
    accountDeleteConfirm: "계정 삭제하기",
    accountDeleteFailed: "삭제하지 못했어요. 다시 시도해 주세요",
    inviteSignedInAs: "{provider} 계정으로 들어가요",
    inviteSwitchAccount: "다른 계정으로 들어가기",
    providerKakao: "카카오",
    villageRenameConfirm: "이 이름으로 할게요",
    villageRenamed: "마을 이름을 바꿨어요",
    villageRenamedBy: "{name}님이 마을 이름을 바꿨어요: 「{village}」",
    letterSaveFailed: "편지를 보내지 못했어요. 다시 시도해 주세요",
    letterDeleteFailed: "편지가 지워지지 않았어요. 잠시 뒤에 시도해 주세요",
    letterAlreadySent: "이 친구에게는 이미 편지를 보냈어요. 편지함에서 고칠 수 있어요",
    createVillageFailed: "마을을 만들지 못했어요. 다시 시도해 주세요",
    creatingVillage: "마을 짓는 중…",
    draftHasVillageTitle: "이미 마을이 있어요",
    draftGoMyVillage: "내 마을로",
    draftMakeNew: "새로 만들기",
    inviteInvalidTitle: "사용할 수 없는 초대 링크예요",
    inviteInvalidDesc: "링크가 잘못됐거나 마을이 없어진 것 같아요. 초대해 준 사람에게 다시 물어봐 주세요",
    inviteCoupleFull: "이 마을은 둘만의 마을이라 이미 가득 찼어요",
    inviteVillageFull: "{max}명이 다 모여서 빈 집이 없어요",
    inviteJoinFailed: "마을에 들어가지 못했어요. 다시 시도해 주세요",
    backToStart: "처음 화면으로",
    inviteLandingTitle: "마을 초대장이 도착했어요",
    inviteEnter: "이 마을에 들어가기",
    createVillageTitle: "마을 만들기",
    createVillageQuestion: "누구와\n마을을 만들까요?",
    kindFriendsCard: "친구와",
    kindCoupleCard: "연인과",
    autoVillageName: "{name}의 마을",
    autoVillageNameFallback: "우리 마을",
    villageNameLabel: "마을 이름",
    villageNamePlaceholder: "예: 대학 동기 모임",
    villageNameTooLong: "{max}자 이내로 입력해 주세요",
    villageKindLabel: "마을 종류",
    kindFriends: "친구 마을",
    kindFriendsDesc: "여럿이 편지로 트리와 집 꾸미기",
    kindCouple: "커플 마을",
    kindCoupleDesc: "둘이서 질문과 편지로",
    villageCapacityLabel: "정원",
    villageCapacityUnit: "명",
    villageCapacityMinus: "한 명 줄이기",
    villageCapacityPlus: "한 명 늘리기",
    createVillageButton: "마을 만들기",
    villageCreated: "마을이 만들어졌어요!",
    inviteLinkLabel: "초대 링크",
    goCustomize: "캐릭터 꾸미러 가기",
    villages: "마을 목록",
    villageCurrent: "지금 여기",
    villageResidentCount: "{n}명",
    villageResidentCapacity: "{n}명 / 정원 {c}명",
    villageMyName: "내 이름: {name}",
    villageNew: "새 마을 만들기",
    villageGoHere: "이 마을로 가기",
    villageStayingHere: "지금 이 마을에 있어요",
    villageSlideOf: "{i} / {n}",
    villageDecorLevel: "트리 장식 {l}/10단계",
    villagePrev: "이전 마을",
    villageNext: "다음 마을",
    villageGoToSlide: "{i}번째로",
    villageListError: "마을 목록을 불러오지 못했어요",
    villageRetry: "다시 불러오기",
    villageBack: "마을로 돌아가기",
    villageDemoNotice: "연습용 마을에서는 이동할 수 없어요",
    coupleQuestions: [
      { q: "상대가 기분 좋을 때 나오는 습관은 무엇인가요?" },
      { q: "상대가 졸릴 때 하는 행동 하나는?" },
      { q: "상대가 자주 쓰는 말버릇은 무엇인가요?" },
      { q: "상대가 사진 찍을 때 꼭 하는 포즈는?" },
      { q: "상대가 삐졌을 때 나오는 신호는 무엇인가요?" },
      { q: "상대가 맛있는 걸 먹을 때 하는 행동은?" },
      { q: "상대를 웃게 만드는 나만의 방법은 무엇인가요?" },
      { q: "크리스마스 사진을 찍는다면?", a: "사람 많아도 유명한 대형 트리 앞", b: "아무도 없는 동네 작은 트리 앞" },
      { q: "크리스마스 케이크는?", a: "딸기 생크림", b: "초코" },
      { q: "눈 오는 날에는?", a: "밖에 나가 놀기", b: "창밖 보며 집콕" },
      { q: "상대를 멀리서 알아볼 수 있는 나만의 포인트는 무엇인가요?" },
      { q: "상대와 꼭 하고 싶은 버킷리스트 한 가지는?" },
      { q: "처음엔 몰랐는데 알고 나서 더 좋아진 상대의 모습은 무엇인가요?" },
      { q: "상대와 있을 때만 나오는 내 모습이 있다면?" },
      { q: "상대가 했던 말 중 아직도 기억에 남는 한마디는?" },
      { q: "상대가 가장 멋있어 보였던 순간은 언제인가요? 그때 상대는 무엇을 하고 있었나요?" },
      { q: "상대가 힘들 때 나에게만 보여 주는 모습이 있다면?" },
      { q: "상대에 대해 나만 알고 있다고 자신하는 것 하나는?" },
      { q: "올해 상대 덕분에 웃었던 사소한 순간을 하나 적어 주세요." },
      { q: "'나만 아는 상대 사용 설명서'를 한 줄로 적어 주세요. (예: 배고프면 말수가 줄어요)" },
      { q: "상대의 이름 앞에 붙일 별명을 지어 주세요. (예: 잠꾸러기 OO)" },
      { q: "크리스마스 선물은?", a: "필요한 걸 미리 말해서 받기", b: "열어 보기 전까진 모르는 깜짝 선물" },
      { q: "썸 탈 때 가장 많이 했던 플러팅은?" },
    ],
    coupleTitle: "우리 둘의 질문지",
    coupleIntro: "{name}님을 떠올리며 하나씩 답해 보세요",
    coupleStep: "질문 {n}",
    coupleLetterLabel: "마지막 편지",
    coupleChoiceMe: "내 선택",
    coupleChoiceGuess: "{name}님의 선택 예상",
    couplePlaceholder: "여기에 적어 주세요",
    coupleLockNote: "답은 12월 25일에 상대에게 보여요",
    coupleSaveNext: "봉투에 담기",
    coupleSaveEdit: "고쳐서 저장",
    coupleSaveFailed: "답을 저장하지 못했어요. 다시 눌러 주세요",
    coupleLetterStep: "마지막으로 {name}님께 편지를 써 주세요",
    coupleLetterButton: "편지 쓰기",
    coupleLetterEdit: "편지 고치기",
    coupleLetterLocked: "질문 {n}개를 더 답하면 편지를 쓸 수 있어요",
    coupleResultsTitle: "우리 둘의 답",
    coupleResultsOpen: "우리 둘의 답 보기",
    coupleMe: "나",
    coupleGuessRight: "예상 적중!",
    coupleGuessWrong: "아쉬워요!",
    coupleNoAnswer: "답이 없어요",
    coupleMailboxPrompt: "질문지 {done}/{total}",
    coupleSealing: "답을 봉투에 담고 있어요",
    coupleSealed: "답을 봉투에 담았어요. 다음 질문은 {name}님 우체통에서 이어서 쓸 수 있어요",
    coupleAnswerChoicePreview: "내 선택: {me} · 예상: {guess}",
    coupleEmptySent: "아직 보낸 게 없어요. {name}님 집 앞 우체통에서 질문에 답해 보세요",
    coupleHowToTitle: "커플 마을 이용 방법",
    coupleHowToStep1Title: "연인을 마을에 초대하기",
    coupleHowToStep1Desc: "메뉴에서 초대 링크를 보내면 둘만의 마을이 완성돼요. 커플 마을은 2명 전용이에요",
    coupleHowToStep2Title: "질문에 하나씩 답하기",
    coupleHowToStep2Desc: "상대 집 앞 우체통을 누르면 질문지가 열려요. 상대를 떠올리며 하나씩 답해 보세요. 내 편지함에서는 보낸 답과 받은 편지를 볼 수 있어요",
    coupleHowToStep3Title: "마지막엔 편지, 그리고 12월 25일",
    coupleHowToStep3Desc: "질문에 다 답하면 마지막으로 편지를 써요. 답과 편지가 모일수록 트리가 꾸며지고, 편지를 받으면 집도 꾸며져요. 12월 25일에 둘의 답을 함께 열어 봐요",
    coupleHowToStep4Title: "장식을 우리 마음대로 꾸미기",
    coupleHowToStep4Desc: "장식을 누르면 모양과 색을 바꿀 수 있어요",
    guestPageTitle: "{name}님에게 편지를 써 주세요",
    guestPageDesc: "편지가 모일수록 {name}님의 집이 꾸며져요. 편지는 12월 25일에 열려요",
    guestNameLabel: "내 이름",
    guestNamePlaceholder: "받는 사람에게 보일 이름",
    guestStart: "편지 쓰기",
    guestSentTitle: "{name}님 우체통에 편지가 들어갔어요!",
    guestHouseLevel: "{name}님의 집 Lv.{lv}",
    guestLevelNames: ["평범한 집", "현관 마루가 생긴 집", "전구가 반짝이는 집", "엘프가 놀러 온 집", "2층으로 커진 집", "황금 별 오두막"],
    guestLevelShortNames: ["현관 마루", "전구", "엘프", "2층집", "황금 별"],
    guestMakeOwn: "나도 마을 만들기",
    guestInvalidTitle: "사용할 수 없는 링크예요",
    guestInvalidDesc: "링크가 잘못되었거나, 받는 사람이 마을을 떠났어요",
    guestClosedTitle: "편지 받기가 끝났어요",
    guestClosedDesc: "12월 25일이 되어 이제 편지를 보낼 수 없어요",
    guestTooMany: "잠시 뒤에 다시 보내 주세요",
    guestSendFailed: "보내지 못했어요. 다시 시도해 주세요",
    guestShareTitle: "{name}님에게 편지를 써 주세요",
    guestShareDesc: "편지가 올 때마다 {name}님의 집이 크리스마스 장식으로 화려해져요",
    storyShare: "내 집 업그레이드",
    storyLettersLeft: "{n}통 남았어요!",
    storyIconStory: "스토리",
    storyIconMore: "더 보기",
    storyStickerHint: "스토리에는 링크 스티커로 붙여 주세요",
    storyCopy: "복사",
    storyShareDesc: "마을 밖 친구들한테도 편지를 받아 보세요",
    storySaveImage: "이미지 저장",
    storyLineButton: "LINE으로 보내기",
    storyLinkCopied: "편지 링크를 복사했어요",
    storyShareUnsupported: "이 브라우저에서는 바로 공유할 수 없어요. 이미지를 저장하고 링크를 복사해 주세요",
    storyLoadFailed: "링크를 만들지 못했어요. 다시 시도해 주세요",
    storyDemo: "연습용 마을에서는 진짜 링크가 만들어지지 않아요",
    storyImageHeadline: "크리스마스 편지",
    storyImageSub: "로그인 없이 1분이면 쓸 수 있어요",
    storyImageSticker: "눌러서 편지 쓰기",
    guestLettersTitle: "마을 밖에서 온 편지",
    guestLettersCount: "{n}통",
    guestLettersLocked: "12월 25일에 열 수 있어요",
    guestLevelUpMine: "편지가 모여서 내 집이 Lv.{lv}가 되었어요!",
    guestLevelUpOther: "{name}님의 집이 Lv.{lv}가 되었어요!",
  },
} satisfies Record<"ja" | "ko", Messages>;
// 영어(en)·중국어(zh·zh-TW)는 messagesEn.ts·messagesZh.ts·messagesZhTw.ts에서 따로 Messages 모양 검사를 받습니다 (satisfies Messages)

/**
 * 기본 언어. 언어를 고르는 방식은 아직 정해지지 않았습니다(로드맵 D-17).
 * 그때까지는 PRD 가정 22("한국어가 아니면 주 타깃인 일본어")에 따라 일본어로 둡니다.
 */
export const DEFAULT_LOCALE: Locale = "ja";

/** 언어 고르기 버튼에 쓰는 이름 (각 언어를 그 언어로 표기) */
export const LOCALE_NAMES: Record<Locale, string> = { ja: "日本語", ko: "한국어", en: "English", "zh-TW": "繁體中文", zh: "简体中文" };

/**
 * <html lang>·lang 속성에 적을 언어 표시. 중국어는 간체(zh-Hans)인지 번체(zh-Hant)인지 알려 줘야
 * 브라우저가 일본식 한자 모양이 아니라 알맞은 중국어 글꼴을 고릅니다 (12.14)
 */
export function htmlLang(locale: Locale): string {
  if (locale === "zh") return "zh-Hans";
  return locale === "zh-TW" ? "zh-Hant-TW" : locale;
}

/**
 * 화면에 보여 줄 문구 묶음 (12.3)
 * 일본어는 말마디 경계에 보이지 않는 줄바꿈 자리(\u200B)를 넣어 둡니다. → 아이폰에서도 "グルー/プ"처럼 낱말 중간이 잘리지 않습니다.
 * (자세한 이유는 i18n/jaLineBreak.ts. 한국어는 띄어쓰기 + CSS keep-all로 이미 해결되어 그대로 씁니다)
 */
const displayMessages: Record<Locale, Messages> = { ja: withJaBreaks(messages.ja), ko: messages.ko, en, zh, "zh-TW": zhTw };

/** 원하는 언어의 문구 묶음을 꺼냅니다. 예: getMessages("ko").tagline */
export function getMessages(locale: Locale = DEFAULT_LOCALE): Messages {
  return displayMessages[locale];
}

/**
 * 줄바꿈 자리 표시가 없는 "원래 글자" 그대로의 문구 묶음.
 * 화면 밖으로 나가는 글자(링크 미리보기 제목·설명 등)에 씁니다. 보이지 않는 글자가 섞이면 검색·복사에서 엉뚱해질 수 있기 때문입니다.
 */
export function getPlainMessages(locale: Locale = DEFAULT_LOCALE): Messages {
  if (locale === "en") return en;
  if (locale === "zh") return zh;
  if (locale === "zh-TW") return zhTw;
  return messages[locale];
}

/**
 * 주소의 ?lang= 값처럼 "밖에서 들어온 글자"를 언어로 바꿉니다. 지원하는 언어가 아니면 null.
 * 예: parseLocale("ko") → "ko", parseLocale("fr") → null
 */
export function parseLocale(value: unknown): Locale | null {
  return LOCALES.includes(value as Locale) ? (value as Locale) : null;
}

/**
 * 휴대폰·브라우저의 언어 표시(예: "ko-KR")를 우리 언어로 바꿉니다. 지원하지 않으면 null.
 * 중국어는 지역·글자 표시를 보고 나눕니다 (12.14)
 *  - 번체: zh-Hant*, 대만(zh-TW), 홍콩(zh-HK), 마카오(zh-MO)
 *  - 간체: 그 밖의 중국어 (zh, zh-CN, zh-SG, zh-Hans*)
 * 💡 글자 표시(Hant·Hans)가 있으면 지역보다 먼저 봅니다. 예: zh-Hans-HK → 간체
 */
export function localeFromLanguageTag(tag: string): Locale | null {
  const parts = tag.toLowerCase().split("-");
  if (parts[0] !== "zh") return parseLocale(parts[0]);
  if (parts.includes("hans")) return "zh";
  return parts.some((p) => p === "hant" || p === "tw" || p === "hk" || p === "mo") ? "zh-TW" : "zh";
}

/**
 * 숫자가 들어가는 문구를 완성합니다: {n}을 숫자로 바꾸고, 단수·복수 표시가 있으면 하나를 고릅니다.
 *
 * 💡 영어는 1개일 때와 여러 개일 때 낱말이 달라요 (1 day / 2 days).
 *    그래서 영어 문구 일부는 "1개일 때|여러 개일 때"처럼 | 로 두 가지를 적어 둡니다.
 *    일본어·한국어 문구에는 | 가 없으므로 {n}만 바뀌고 그대로 나옵니다.
 *
 * 예: countText("{n} day|{n} days", 1) → "1 day"
 *     countText("{n} day|{n} days", 24) → "24 days"
 *     countText("D-{n}", 24) → "D-24"
 */
export function countText(text: string, n: number): string {
  const [one, many = one] = text.split("|");
  return (n === 1 ? one : many).replaceAll("{n}", String(n));
}
