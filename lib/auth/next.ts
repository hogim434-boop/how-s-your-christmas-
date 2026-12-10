// "로그인 전후에 어느 화면으로 보낼지"를 정하는 규칙 모음입니다. (로드맵 Task 007)
// 계산만 하는 순수 함수라서 서버·브라우저 어디서나 쓸 수 있고, 테스트(next.test.ts)로 확인합니다.
//
// 💡 next란? 로그인하지 않은 사람이 마을 주소로 바로 들어오면 로그인 화면으로 보내는데,
//    그때 "원래 가려던 주소"를 next라는 이름으로 기억해 두었다가 로그인 뒤 그곳으로 돌려보냅니다.

/** 로그인 실패 종류 (로그인 화면에 ?error=... 로 전달) */
export const AUTH_ERRORS = ["cancelled", "failed", "state_mismatch", "config"] as const;
export type AuthError = (typeof AUTH_ERRORS)[number];

/** 안내 종류 (?notice=... 로 전달) */
export const NOTICES = ["not_resident"] as const;
export type Notice = (typeof NOTICES)[number];

/** 주소로 받은 값이 우리가 아는 실패 종류면 그 값을, 아니면 undefined */
export function parseAuthError(value: unknown): AuthError | undefined {
  return AUTH_ERRORS.find((code) => code === value);
}

/** 주소로 받은 값이 우리가 아는 안내 종류면 그 값을, 아니면 undefined */
export function parseNotice(value: unknown): Notice | undefined {
  return NOTICES.find((code) => code === value);
}

/** 가짜 데이터로 그리는 연습용 마을 주소. 개발 중에는 로그인 없이 열어 둡니다 */
export const DEMO_VILLAGE_ID = "demo";

/**
 * 개발용 기능(연습용 마을, 주소의 ?dev 장식 단계 슬라이더)을 쓸 수 있는지.
 * 내 컴퓨터에서 `npm run dev`로 켰을 때만 true이고, 배포된 서비스(운영)에서는 false입니다.
 * (Task 010: 운영에서는 아무나 가짜 마을을 열거나 장식을 미리 보지 못하게 닫습니다)
 *
 * 예외: 서버 환경 변수 HYC_DEV_TOOLS=1 이 있으면 운영 빌드에서도 켜집니다. (Task 025-1)
 *  - 성능을 잴 때는 실제 배포와 같은 "운영 빌드"로 재야 정확한데, 그때 연습용 마을이 필요해서 둔 문입니다.
 *  - 내 컴퓨터에서만 씁니다: `HYC_DEV_TOOLS=1 npx next start -p 3111`
 *  - ⚠️ Vercel(배포 서비스)의 환경 변수에는 절대 넣지 않습니다. 넣으면 누구나 연습용 마을을 열 수 있습니다.
 *  - 💡 NEXT_PUBLIC_ 으로 시작하지 않는 값이라 브라우저로 나가지 않고, 서버가 요청을 받을 때마다 읽습니다.
 */
export function devToolsEnabled(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  flag: string | undefined = process.env.HYC_DEV_TOOLS,
): boolean {
  return nodeEnv === "development" || flag === "1";
}

/** 마지막으로 들어간 마을을 기억하는 쿠키 이름 (PRD 가정 13) */
export const LAST_VILLAGE_COOKIE = "hyc_last_village";

/** 주소가 마을 화면이면 그 마을 번호를, 아니면(연습용 마을 포함) null */
export function villageIdFromPath(pathname: string): string | null {
  const match = /^\/village\/([^/]+)/.exec(pathname);
  return match && match[1] !== DEMO_VILLAGE_ID ? match[1] : null;
}

/** next로 받을 수 있는 가장 긴 길이 */
const MAX_NEXT_LENGTH = 300;

/**
 * 로그인 뒤 돌아갈 주소(next)가 "우리 앱 안의 주소"인지 확인합니다. 안전하면 그 주소를, 아니면 null.
 *
 * 💡 왜 확인하나요? 나쁜 사람이 `?next=https://가짜사이트` 같은 링크를 퍼뜨리면,
 *    우리 앱에서 로그인한 직후 가짜 사이트로 넘어가 속을 수 있습니다(오픈 리다이렉트).
 *    그래서 "/"로 시작하는 우리 앱 안의 주소만 받습니다.
 */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (value.length < 2 || value.length > MAX_NEXT_LENGTH) return null;
  // "/"로 시작해야 하고, "//"나 "/\"로 시작하면 브라우저가 다른 사이트 주소로 해석할 수 있어 막습니다
  if (value[0] !== "/" || value[1] === "/" || value[1] === "\\") return null;
  // 역슬래시, 줄바꿈 같은 보이지 않는 글자가 섞인 주소도 받지 않습니다
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;
  // 로그인 처리용 주소로 되돌려 보내면 같은 자리를 맴돌 수 있습니다
  if (value === "/auth" || value.startsWith("/auth/") || value.startsWith("/auth?")) return null;
  return value;
}

/** 초대 코드로 쓸 수 있는 글자인지 확인합니다 (영문·숫자·-·_ 1~64자). 아니면 null */
export function safeInviteCode(value: unknown): string | null {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value) ? value : null;
}

/** 로그인해야만 볼 수 있는 주소인지: 마을 만들기, 마을 화면 (연습용 마을은 제외) */
export function isProtectedPath(pathname: string): boolean {
  if (pathname === "/villages/new" || pathname.startsWith("/villages/new/")) return true;
  return villageIdFromPath(pathname) !== null;
}

/**
 * 로그인이 실패·취소됐을 때 돌아갈 "새 로그인 단계" 주소 (12.9)
 * 옷 입히기 → 로그인 흐름에서 온 사람은 예전 첫 화면이 아니라 방금 보던 로그인 단계(꾸민 캐릭터 그대로)로 돌려보냅니다
 *  - 처음 온 사람: 돌아갈 주소가 /villages/new?k=..&p=..&v=..&n=..  → /start?같은 값&auth=에러
 *  - 초대받은 사람: 돌아갈 주소가 /invite/코드/join?p=..           → /invite/코드?p=..&auth=에러
 * 그 밖의 경우는 null (예전 로그인 화면을 씁니다)
 * 💡 ?error= 는 초대 화면이 "없는 초대·정원 초과" 안내에 이미 쓰고 있어서, 로그인 안내는 ?auth= 로 나눴습니다
 */
export function retryLoginPath(next: string | null, error: AuthError): string | null {
  if (!next) return null;
  const url = new URL(next, "http://localhost");
  const query = url.searchParams;
  if (url.pathname === "/villages/new" && query.get("k") && query.get("p") && query.get("n")) {
    query.set("auth", error);
    return `/start?${query.toString()}`;
  }
  const join = url.pathname.match(/^\/invite\/([^/]+)\/join$/);
  const code = join ? safeInviteCode(decodeURIComponent(join[1])) : null;
  const parts = query.get("p");
  if (code && parts) return `/invite/${encodeURIComponent(code)}?${new URLSearchParams({ p: parts, auth: error }).toString()}`;
  return null;
}

/** 로그인 화면 주소를 만듭니다. 돌아갈 주소·초대 코드·안내를 ? 뒤에 붙입니다 */
export function loginUrl(options: { next?: string | null; invite?: string | null; error?: AuthError; notice?: Notice } = {}): string {
  const params = new URLSearchParams();
  const next = safeNextPath(options.next);
  // 옷 입히기 → 로그인 흐름에서 실패·취소했으면 그 로그인 단계로 돌려보냅니다 (12.9)
  const retry = options.error ? retryLoginPath(next, options.error) : null;
  if (retry) return retry;
  const invite = safeInviteCode(options.invite);
  if (next) params.set("next", next);
  if (invite) params.set("invite", invite);
  if (options.error) params.set("error", options.error);
  if (options.notice) params.set("notice", options.notice);
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

/**
 * 로그인에 성공한 사람을 어느 화면으로 보낼지 정합니다. (PRD "로그인 화면 → 다음 이동")
 *  1) 초대 링크로 왔으면 → 입주 처리 주소 (/invite/코드/join: 그 마을 주민이 된 뒤 마을로 보내 줌)
 *  2) 원래 가려던 주소(next)가 있으면 → 그 주소
 *  3) 속한 마을이 있으면 → 마지막으로 들어간 마을 (기억이 없거나 이제 주민이 아니면 가장 최근에 입주한 마을)
 *  4) 속한 마을이 없으면 → 마을 만들기
 */
export function resolveAfterLogin(input: {
  next?: string | null;
  inviteCode?: string | null;
  /** 내가 속한 마을 번호들. 가장 최근에 입주한 마을이 맨 앞 */
  villageIds: string[];
  /** 마지막으로 들어간 마을 번호 (브라우저 쿠키에 기억해 둔 값) */
  lastVillageId?: string | null;
}): string {
  const invite = safeInviteCode(input.inviteCode);
  const next = safeNextPath(input.next);
  // (12.8) 로그인 전에 옷을 입히고 온 초대받은 사람: 그 옷을 실은 입주 주소로 바로 (닉네임은 로그인 이름)
  if (invite && next?.startsWith(`/invite/${invite}/join?`)) return next;
  // 초대 화면으로 돌려보냅니다 → 거기서 이 마을에서 쓸 닉네임을 정하고 들어갑니다 (11.27 사용자 요청)
  // (이미 그 마을 주민이면 초대 화면이 바로 마을로 보내 줍니다)
  if (invite) return `/invite/${invite}`;

  if (next) return next;

  if (input.villageIds.length > 0) {
    const last = input.lastVillageId && input.villageIds.includes(input.lastVillageId) ? input.lastVillageId : input.villageIds[0];
    return `/village/${last}`;
  }
  return "/villages/new";
}
