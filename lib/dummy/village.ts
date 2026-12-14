// 서버·DB가 아직 없을 때 마을 화면을 확인하기 위한 "가짜 마을 데이터"입니다.
// (로드맵 Task 004. 나중에 진짜 데이터(Supabase)로 바뀌어도 모양은 같게 유지합니다)
// 이름은 화면 문구가 아니라 "데이터"라서 여기에 그대로 둡니다.

import { demoGuestLevels } from "@/lib/guest/levels";
import { MAX_DECOR_LEVEL } from "@/lib/decor/decorTable";
import type { AnswerMap } from "@/lib/couple/questions";
import type { VillageData, VillageResident } from "@/lib/village/data";
import { MAX_GHOSTS } from "./ghosts";

export const MIN_RESIDENTS = 1;
export const MAX_RESIDENTS = 20;
export const DEFAULT_RESIDENTS = 6;

/** 가짜 주민 이름 20개 (첫 번째가 "나") */
const DUMMY_NAMES = [
  "ゆうき", "하은", "さくら", "민준", "はると",
  "서연", "ひなた", "지우", "りん", "도윤",
  "あおい", "수아", "そうた", "예린", "みお",
  "현우", "ゆな", "지안", "れん", "소라",
];

/** 가짜 마을의 초대 코드 (진짜 코드가 아니라서 초대 화면에서는 "없는 초대"로 나옵니다) */
export const DEMO_INVITE_CODE = "demo";

/** 가짜 마을 이름 (초대 링크 입구·로그인 화면에서도 씁니다) */
export const DUMMY_VILLAGE_NAME = "Dummy Village";

/** 가짜 주민 (진짜 주민과 같은 모양 — lib/village/data.ts) */
export type DummyResident = VillageResident;

/** 가짜 마을: 진짜 마을과 같은 모양에, 가짜 편지용 값만 하나 더 있습니다 */
export type DummyVillage = VillageData & {
  /** 내가 편지를 보낸 주민의 id 목록 (가짜 편지의 처음 상태) */
  sentTo: string[];
};

/** min~max 범위 밖의 값을 범위 안으로 끌어 옵니다. 정수가 아니면 내림합니다. */
function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

/** 연습용 커플 마을에 뽑힌 질문 (⚡ 5개 — 🎲 8·9번 포함 — + ⏳ 4개) */
export const DEMO_COUPLE_QUESTIONS: readonly number[] = [1, 3, 5, 8, 9, 11, 13, 16, 20];

/** 연습용 커플 마을의 "상대 답" (12.25 이후 보기 확인용, ?unlock=1). 🎲 답은 저장 모양(JSON) 그대로 */
export const DEMO_PARTNER_ANSWERS: AnswerMap = {
  1: "콧노래를 흥얼거려요 / 鼻歌を歌う",
  3: "\"진짜?\" / 「ほんとに?」",
  5: "대답이 짧아져요 / 返事が短くなる",
  8: '{"me":"b","guess":"b"}',
  9: '{"me":"a","guess":"b"}',
  11: "걸음걸이 / 歩き方",
  13: "작은 것도 잘 기억해 줘요 / 小さなことも覚えていてくれる",
  16: "처음 만난 날 길을 찾아 줄 때 / 初めて会った日、道を探してくれたとき",
  20: "졸리면 말이 느려져요 / 眠いと話し方がゆっくりになります",
};

/** 가짜 마을을 만듭니다. n = 주민 수(1~20), level = 장식 단계(0~10), couple = 커플 마을(주민 2명 고정) */
export function getDummyVillage(options: {
  id: string;
  n: number;
  level: number;
  couple?: boolean;
  /** 주민 이름 목록 (0번이 나). 없으면 기본 가짜 이름. 홍보 영상 촬영 모드에서 언어별 이름을 넣을 때 씁니다 */
  names?: readonly string[];
  /** 마을 밖 편지로 바뀐 집 단계 (?guest=) */
  guest?: number | "mix";
  /** 개발용 정원 (?cap=). 주면 "내가 만든 마을"로 열어 메뉴의 정원 조절을 확인합니다 (12.4) */
  cap?: number;
}): DummyVillage {
  const n = options.couple ? 2 : clamp(options.n, MIN_RESIDENTS, MAX_RESIDENTS);
  const level = clamp(options.level, 0, MAX_DECOR_LEVEL);

  const residents: DummyResident[] = (options.names ?? DUMMY_NAMES).slice(0, n).map((name, i) => ({
    id: `r${i + 1}`,
    name,
    isMe: i === 0,
    // 가짜 마을의 꾸미기 값은 이 브라우저에 따로 저장합니다 (lib/character/parts.ts)
    characterParts: null,
  }));

  return {
    id: options.id,
    name: DUMMY_VILLAGE_NAME,
    kind: options.couple ? "couple" : "friends",
    inviteCode: DEMO_INVITE_CODE,
    isDemo: true,
    // 연습용 마을은 보통 "만든 사람 아님"으로 둡니다(메뉴의 정원 창에서 숫자만 보임).
    // ?cap=을 주면 정원 조절을 확인할 수 있게 "내가 만든 마을"로 엽니다 (저장하면 화면 안에서만 바뀝니다)
    isCreator: !options.couple && options.cap !== undefined,
    // 연습용 마을의 정원은 주민 수와 같게 둡니다 (진행률은 장식 단계 값으로 보여 주므로 계산에 쓰이지 않음)
    // ?cap=을 주면 그 값을 씁니다(주민 수보다 작으면 주민 수). 정원 조절 확인용
    capacity: !options.couple && options.cap !== undefined ? Math.max(n, options.cap) : n,
    // 아래 네 값은 진짜 마을용 칸입니다. 연습용 마을의 편지는 lib/dummy/letters.ts가 따로 만듭니다
    doneCount: 0,
    lettersClosed: false,
    sentLetters: [],
    receivedLetters: [],
    ornamentDesigns: {},
    // 연습용 커플 마을: 질문은 정해 둔 9개, 내 답은 비어 있음(화면 안에서만 기억), 상대 답은 잠금이 풀리면 화면이 DEMO_PARTNER_ANSWERS를 씁니다
    couple: options.couple ? { questions: [...DEMO_COUPLE_QUESTIONS], myAnswers: {}, partnerAnswers: null } : null,
    guestLevels: demoGuestLevels(residents.map((r) => r.id), options.guest),
    residents,
    // 나(r1) 말고, 홀수 번째 주민 몇 명에게 보낸 것으로 가정
    // 커플 마을은 질문을 다 답해야 편지를 쓰므로, 처음에는 보낸 편지가 없습니다
    sentTo: options.couple ? [] : residents.filter((r, i) => !r.isMe && i % 2 === 1).map((r) => r.id),
    level,
  };
}

export type DummyOptions = {
  n: number;
  level: number;
  dev: boolean;
  tree: boolean;
  /** true면 마을 화면이 열릴 때 캐릭터 꾸미기 창을 바로 엽니다 (입주 직후 흐름 확인용) */
  customize: boolean;
  /** true면 막 입주한 것으로 보고 이용 방법을 보여 줍니다 (꾸미기 창은 열지 않음). 로그인 전에 옷을 입히고 온 사람용 (?joined=1, 12.7) */
  joined: boolean;
  /** true면 12.25가 지난 것처럼 편지 잠금을 풉니다 (잠금 해제 뒤 화면 확인용) */
  unlock: boolean;
  /** true면 연습용 마을을 커플 마을(2명, 질문지)로 엽니다 (?couple=1, Task 018 확인용) */
  couple: boolean;
  /** 개발용: 다른 주민이 접속해 있는 것처럼 보여 줄 가짜 주민 수 (0~30). 함께 걷기(Task 025·026) 확인·성능 측정용 */
  ghosts: number;
  /** 개발용: true면 가짜 주민이 걸어 다닙니다 */
  ghostwalk: boolean;
  /** 개발용: true면 가짜 주민이 몇 초마다 감정표현을 합니다 (Task 029 확인용) */
  ghostemote: boolean;
  /** 개발용: 내 인사 요청을 반드시 받는 가짜 주민 수 (0~3, Task 030 여럿 하이파이브 확인용). 0이면 절반 확률로 한 명 */
  ghostaccept: number;
  /** 개발용: true면 화면에 초당 장면 수(FPS)를 보여 줍니다 */
  fps: boolean;
  /** 개발용: true면 다른 주민을 예전 방식(한 명씩 따로 그리기)으로 그립니다. 새 방식(Task 026)과 비교할 때 씁니다 */
  classic: boolean;
  /** 개발용: 이 날짜인 것처럼 보여 줍니다 (예: "2026-12-25T00:00", 한국 시간). 12.25 연출(Task 021) 확인용. 없으면 진짜 오늘 */
  date?: string;
  /** 개발용: 홍보 영상 촬영 모드에서 찍을 클립 번호 (예: "C13"). lib/trailer/clips.ts 참고. 없으면 평소 화면 */
  shoot?: string;
  /** 개발용: 촬영 모드의 화면 언어 ("ko" | "ja"). 촬영할 때만 씁니다 */
  lang?: "ko" | "ja";
  /** 개발용: 마을 밖 편지로 바뀐 집 단계 (?guest=0~5 모든 집, ?guest=mix 집마다 0~5). 안 B 확인용 */
  guest?: number | "mix";
  /** 개발용: 정원 (?cap=3~30). 주면 "내가 만든 마을"로 열려 메뉴에서 정원을 바꿔 볼 수 있습니다 (12.4 확인용) */
  cap?: number;
  /** 개발용: 초대받은 사람의 첫 편지 뒤 머리 위 말풍선(PlayerBubble.tsx)을 바로 띄웁니다 (?bubble=1, 12.8 확인용) */
  bubble?: boolean;
  /** 개발용: 연습용 마을에서 새 편지를 보내면 바로 머리 위 말풍선을 띄웁니다 (?bubble=send, 12.8 확인용) */
  bubbleAfterSend?: boolean;
  /**
   * 개발용: ?bubble=send와 함께 써서 말풍선이 뜨는 속도를 확인합니다 (12.8 A안 확인용)
   *  - ?lag=300: 서버와 한 번 주고받는 데 걸리는 시간(ms)을 흉내 냅니다 (없으면 300)
   *  - ?old=1: A안 전처럼 "편지 저장 → 마을 확인" 두 번 기다립니다 (없으면 A안: 편지 저장 한 번만)
   */
  bubbleLag?: number;
  bubbleOld?: boolean;
  /** 개발용: 내 캐릭터에게 이 펫을 붙입니다 (?pet=dog, 12.10 펫 따라다니기 확인용) */
  pet?: string;
  /** 개발용: 가짜 주민들에게 펫을 종류별로 돌아가며 붙입니다 (?pets=1) */
  pets?: boolean;
  /**
   * 개발용: 받은 가짜 편지의 편지지 (12.11 유료 편지지 전용 봉투 확인용)
   *  - ?paper=santa 처럼 편지지 이름: 모든 편지가 그 편지지
   *  - ?paper=premium: 유료 편지지 20종을 편지마다 돌아가며
   */
  paper?: string;
};

/** 개발용 옵션(가짜 주민·FPS 표시·장식 슬라이더·날짜 바꾸기)을 모두 끕니다. 운영에서 진짜 마을을 열 때 씁니다 */
export function withoutDevOptions(options: DummyOptions): DummyOptions {
  return { ...options, dev: false, ghosts: 0, ghostwalk: false, ghostemote: false, ghostaccept: 0, fps: false, classic: false, date: undefined, shoot: undefined, lang: undefined, guest: undefined, cap: undefined, bubble: false, bubbleAfterSend: false, bubbleLag: undefined, bubbleOld: false, pet: undefined, pets: false, paper: undefined };
}

type SearchParams = Record<string, string | string[] | undefined>;

/** 주소 뒤의 ?n=6&level=3&dev=1&tree=1 같은 값을 읽습니다. ghosts=5&ghostwalk=1&fps=1&classic=1은 함께 걷기(Task 025·026) 개발용입니다. 없으면 기본값(n=6, level=0, 나머지는 false). tree=1은 "트리 전체 보기" 카메라, customize=1은 꾸미기 창 바로 열기, unlock=1은 편지 잠금 풀기 확인용입니다. */
export function parseDummyOptions(params: SearchParams): DummyOptions {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const num = (v: string | string[] | undefined, fallback: number) => {
    const raw = first(v);
    if (raw === undefined || raw.trim() === "") return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const dev = first(params.dev);
  return {
    n: clamp(num(params.n, DEFAULT_RESIDENTS), MIN_RESIDENTS, MAX_RESIDENTS),
    level: clamp(num(params.level, 0), 0, MAX_DECOR_LEVEL),
    // ?dev 처럼 값 없이 써도 켜지게 합니다 (0·false일 때만 꺼짐)
    dev: dev !== undefined && dev !== "0" && dev !== "false",
    tree: first(params.tree) === "1",
    customize: first(params.customize) === "1",
    joined: first(params.joined) === "1",
    unlock: first(params.unlock) === "1",
    couple: first(params.couple) === "1",
    ghosts: clamp(num(params.ghosts, 0), 0, MAX_GHOSTS),
    ghostwalk: first(params.ghostwalk) === "1",
    ghostemote: first(params.ghostemote) === "1",
    ghostaccept: clamp(num(params.ghostaccept, 0), 0, 3),
    fps: first(params.fps) === "1",
    classic: first(params.classic) === "1",
    date: first(params.date) || undefined,
    shoot: first(params.shoot) || undefined,
    lang: first(params.lang) === "ja" ? "ja" : first(params.lang) === "ko" ? "ko" : undefined,
    guest: first(params.guest) === "mix" ? "mix" : first(params.guest) === undefined ? undefined : clamp(num(params.guest, 0), 0, 5),
    cap: first(params.cap) === undefined ? undefined : clamp(num(params.cap, 0), 3, 30),
    bubble: first(params.bubble) === "1",
    bubbleAfterSend: first(params.bubble) === "send",
    pet: first(params.pet) || undefined,
    pets: first(params.pets) === "1",
    paper: first(params.paper) || undefined,
    bubbleLag: clamp(num(params.lag, 300), 0, 5000),
    bubbleOld: first(params.old) === "1",
  };
}
