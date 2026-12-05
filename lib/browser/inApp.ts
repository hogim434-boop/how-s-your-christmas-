// 메신저 앱 "안의 브라우저"(인앱 브라우저)를 알아내고, 바깥 브라우저로 여는 주소를 만드는 순수 함수입니다. (12.4)
//
// 💡 왜 필요한가요? 라인·카카오톡에서 링크를 누르면 앱 안의 작은 브라우저로 열립니다.
//    이 브라우저는 Safari·Chrome과 로그인 기록(쿠키)을 따로 씁니다. 그래서 로그인 도중
//    Safari로 넘어갔다 돌아오면 "누가 로그인을 시작했는지"를 잃어버려 로그인이 꼬일 수 있습니다.
//    처음부터 바깥 브라우저에서 열면 이런 일이 없습니다.
// 12.4: 인스타그램 DM으로도 초대를 보내게 되어, 인스타그램 안의 브라우저도 같이 넘깁니다.
// 12.6: X(트위터) 광고로 온 사람도 넘깁니다. X 안의 브라우저에서는 「LINEではじめる」를 눌러도
//       LINE 앱으로 넘어가지 않고 LINE 아이디·비밀번호를 직접 쳐야 해서, 광고 방문자 대부분이 로그인에서 멈췄습니다.
//       Safari·Chrome에서는 LINE 앱으로 바로 넘어가 한 번에 로그인됩니다.

export type InAppKind = "line" | "kakaotalk" | "instagram" | "x";

/**
 * 브라우저 정보(userAgent 글자)를 보고 어느 앱 안의 브라우저인지 알려 줍니다. 아니면 null.
 * 💡 userAgent: 브라우저가 "나는 누구다"라고 스스로 밝히는 글자.
 *    라인은 " Line/버전", 카카오톡은 "KAKAOTALK", 인스타그램은 "Instagram 버전"을 넣습니다.
 *    X는 아이폰에서 "Twitter for iPhone/버전", 안드로이드에서 "TwitterAndroid"를 넣습니다 (앱 이름이 X로 바뀐 뒤에도 그대로).
 */
export function detectInApp(userAgent: string): InAppKind | null {
  if (/KAKAOTALK/i.test(userAgent)) return "kakaotalk";
  if (/\bLine\//.test(userAgent)) return "line";
  if (/\bInstagram\b/.test(userAgent)) return "instagram";
  if (/Twitter for iP(hone|ad)|TwitterAndroid/.test(userAgent)) return "x";
  return null;
}

/** 안드로이드 휴대폰인지 (인스타그램은 아이폰·안드로이드마다 넘기는 방법이 달라서 필요합니다) */
function isAndroid(userAgent: string): boolean {
  return /Android/i.test(userAgent);
}

/**
 * 바깥 브라우저(Safari·Chrome 등 기본 브라우저)로 같은 주소를 여는 주소를 만듭니다.
 *  - 라인: 주소 뒤에 openExternalBrowser=1 을 붙이면 라인이 기본 브라우저로 넘겨 줍니다 (라인 공식 기능)
 *  - 카카오톡: kakaotalk://web/openExternal?url=주소 를 열면 카카오톡이 기본 브라우저로 넘겨 줍니다
 *  - 인스타그램·X: 공식 방법이 없어서, 휴대폰이 제공하는 "이 브라우저로 열어 줘" 주소를 씁니다
 *      · 아이폰: https:// 앞에 x-safari- 를 붙이면 Safari가 열립니다 (iOS 17 이상)
 *      · 안드로이드: intent:// 주소로 Chrome에게 열어 달라고 부탁합니다.
 *        Chrome이 없으면 browser_fallback_url(원래 주소)로 돌아와 인스타 안에서 그대로 보입니다
 */
export function externalBrowserUrl(kind: InAppKind, currentUrl: string, userAgent = ""): string {
  if (kind === "kakaotalk") return `kakaotalk://web/openExternal?url=${encodeURIComponent(currentUrl)}`;
  if (kind === "instagram" || kind === "x") {
    if (isAndroid(userAgent)) {
      const url = new URL(currentUrl);
      const scheme = url.protocol.replace(":", "");
      // 예: intent://example.com/invite/abc?lang=ko#Intent;scheme=https;package=com.android.chrome;...;end
      return (
        `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${scheme};package=com.android.chrome;` +
        `S.browser_fallback_url=${encodeURIComponent(currentUrl)};end`
      );
    }
    return `x-safari-${currentUrl}`;
  }
  const url = new URL(currentUrl);
  url.searchParams.set("openExternalBrowser", "1");
  return url.toString();
}

/**
 * 페이지를 열자마자 바깥 브라우저로 넘길지 정합니다. (12.4: 라인·카카오톡·인스타그램에서 누르면 모두 브라우저로)
 *  - 라인: 주소에 이미 openExternalBrowser=1 이 있는데도 라인 안에서 열렸다면, 라인이 넘겨 주지 못한 것입니다.
 *          또 넘기면 같은 자리를 맴돌기만 하므로 넘기지 않습니다
 *  - 카카오톡·인스타그램·X: 이번 방문에서 이미 한 번 시도했으면(triedBefore) 다시 하지 않습니다.
 *              카카오톡 안의 화면은 그대로 남아 있어서, 돌아왔을 때 또 튕겨 나가지 않게 하려는 것입니다
 */
export function shouldEscape(kind: InAppKind, currentUrl: string, triedBefore: boolean): boolean {
  if (triedBefore) return false;
  if (kind === "line") return new URL(currentUrl).searchParams.get("openExternalBrowser") !== "1";
  return true;
}
