// 메신저 앱 "안의 브라우저"(인앱 브라우저)를 알아내고, 바깥 브라우저로 여는 주소를 만드는 순수 함수입니다. (12.4)
//
// 💡 왜 필요한가요? 라인·카카오톡에서 링크를 누르면 앱 안의 작은 브라우저로 열립니다.
//    이 브라우저는 Safari·Chrome과 로그인 기록(쿠키)을 따로 씁니다. 그래서 로그인 도중
//    Safari로 넘어갔다 돌아오면 "누가 로그인을 시작했는지"를 잃어버려 로그인이 꼬일 수 있습니다.
//    처음부터 바깥 브라우저에서 열면 이런 일이 없습니다.

export type InAppKind = "line" | "kakaotalk";

/**
 * 브라우저 정보(userAgent 글자)를 보고 어느 앱 안의 브라우저인지 알려 줍니다. 아니면 null.
 * 💡 userAgent: 브라우저가 "나는 누구다"라고 스스로 밝히는 글자. 라인은 " Line/버전", 카카오톡은 "KAKAOTALK"를 넣습니다.
 */
export function detectInApp(userAgent: string): InAppKind | null {
  if (/KAKAOTALK/i.test(userAgent)) return "kakaotalk";
  if (/\bLine\//.test(userAgent)) return "line";
  return null;
}

/**
 * 바깥 브라우저(Safari·Chrome 등 기본 브라우저)로 같은 주소를 여는 주소를 만듭니다.
 *  - 라인: 주소 뒤에 openExternalBrowser=1 을 붙이면 라인이 기본 브라우저로 넘겨 줍니다 (라인 공식 기능)
 *  - 카카오톡: kakaotalk://web/openExternal?url=주소 를 열면 카카오톡이 기본 브라우저로 넘겨 줍니다
 */
export function externalBrowserUrl(kind: InAppKind, currentUrl: string): string {
  if (kind === "kakaotalk") return `kakaotalk://web/openExternal?url=${encodeURIComponent(currentUrl)}`;
  const url = new URL(currentUrl);
  url.searchParams.set("openExternalBrowser", "1");
  return url.toString();
}

/**
 * 페이지를 열자마자 바깥 브라우저로 넘길지 정합니다. (12.4: 라인·카카오톡에서 누르면 모두 브라우저로)
 *  - 라인: 주소에 이미 openExternalBrowser=1 이 있는데도 라인 안에서 열렸다면, 라인이 넘겨 주지 못한 것입니다.
 *          또 넘기면 같은 자리를 맴돌기만 하므로 넘기지 않습니다 (그때는 초대 화면의 버튼으로 직접 열 수 있음)
 *  - 카카오톡: 이번 방문에서 이미 한 번 시도했으면(triedBefore) 다시 하지 않습니다.
 *              카카오톡 안의 화면은 그대로 남아 있어서, 돌아왔을 때 또 튕겨 나가지 않게 하려는 것입니다
 */
export function shouldEscape(kind: InAppKind, currentUrl: string, triedBefore: boolean): boolean {
  if (triedBefore) return false;
  if (kind === "line") return new URL(currentUrl).searchParams.get("openExternalBrowser") !== "1";
  return true;
}
