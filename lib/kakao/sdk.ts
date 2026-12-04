// 카카오 JavaScript 스크립트(SDK)를 여러 곳에서 함께 쓰기 위한 공통 값입니다. (12.4)
// 카카오 로그인 버튼(components/auth/KakaoLoginButton.tsx)과
// 초대 링크 카카오톡 공유 버튼(components/village/InviteSharePanel.tsx)이 같은 스크립트·같은 키를 씁니다.
//
// 💡 SDK: 카카오가 만들어 둔 기능 묶음. 이 스크립트를 페이지에 실으면 window.Kakao 라는 이름으로 쓸 수 있습니다.
// ⚠️ NEXT_PUBLIC_KAKAO_JS_KEY 가 없으면 스크립트를 싣지 않습니다. 그때는 각 버튼이 준비해 둔 예비 방법으로 동작합니다.

/** 카카오 JavaScript 키. 브라우저에서 쓰라고 만든 공개 값입니다 (카카오 콘솔에 등록한 사이트 주소에서만 동작) */
export const KAKAO_JS_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;
/** 카카오 스크립트 주소와 "내용이 바뀌지 않았는지" 확인하는 값(integrity). 버전을 올릴 때 둘을 함께 바꿉니다 */
export const KAKAO_SDK_URL = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.3/kakao.min.js";
export const KAKAO_SDK_INTEGRITY = "sha384-oroumrnFVE0xtgqyDZJARgERibXg2C28380uaUZz2kHDS5CR7tu20eGiOU6GkTpy";

/** 카카오 스크립트가 window에 올려 주는 것 중 우리가 쓰는 부분 */
export type KakaoSdk = {
  init: (key: string) => void;
  isInitialized: () => boolean;
  Auth: { authorize: (options: { redirectUri: string; state: string; scope: string }) => void };
  // sendScrap: 주소를 주면 카카오가 그 페이지의 미리보기 정보(제목·그림)를 읽어 카드로 만들어 보내 줍니다
  Share: { sendScrap: (options: { requestUrl: string }) => void };
};

/** 스크립트가 실렸으면 window.Kakao를, 아니면 undefined를 돌려줍니다 */
export function kakaoSdk(): KakaoSdk | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { Kakao?: KakaoSdk }).Kakao;
}

/** 키가 있고, 스크립트가 실렸고, 초기화까지 끝났을 때만 SDK를 돌려줍니다 (바로 쓸 수 있는 상태) */
export function readyKakaoSdk(): KakaoSdk | undefined {
  if (!KAKAO_JS_KEY) return undefined;
  const sdk = kakaoSdk();
  return sdk && sdk.isInitialized() ? sdk : undefined;
}

/** 스크립트가 다 실린 뒤에 부르면, 아직 초기화하지 않았을 때만 키로 초기화합니다 */
export function initKakaoSdk(): void {
  const sdk = kakaoSdk();
  if (KAKAO_JS_KEY && sdk && !sdk.isInitialized()) sdk.init(KAKAO_JS_KEY);
}
