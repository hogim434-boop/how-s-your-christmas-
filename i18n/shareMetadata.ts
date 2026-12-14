// 링크 미리보기(카카오톡·LINE에 주소를 붙이면 뜨는 제목·설명 상자)를 언어에 맞게 만드는 도우미입니다.
//
// 💡 미리보기는 받는 사람의 폰이 아니라 메신저 서버가 우리 페이지에 한 번 들어와서 만듭니다.
//    메신저 서버는 사용자가 브라우저에 저장한 언어를 볼 수 없으므로,
//    보내는 사람이 고른 언어를 주소 끝(?lang=ko)에 담아 보내고, 여기서 그 값을 읽어 문구를 고릅니다.
//
// ⚠️ 미리보기 그림(app/opengraph-image.jpg)도 여기서 직접 적습니다.
//    page.tsx가 openGraph를 새로 정하면, 바깥(layout)에서 자동으로 붙던 그림 정보까지 통째로 덮어써져 그림이 사라지기 때문입니다.

import type { Metadata } from "next";
import { DEFAULT_LOCALE, getPlainMessages, parseLocale, type Locale } from "./messages";

/** 미리보기 그림 (app/opengraph-image.jpg, 1200×630). 앞쪽 사이트 주소는 배포할 때 Next.js가 붙여 줍니다 */
const SHARE_IMAGE = { url: "/opengraph-image.jpg", width: 1200, height: 630, alt: "How's your Christmas" };

/**
 * Google AdSense 게시자 ID (12.9 가입). 구글이 "이 사이트가 이 AdSense 계정 것"임을 확인하는 표시에 씁니다.
 * 💡 공개되는 값이라 코드에 그대로 둬도 괜찮습니다. public/ads.txt 에도 같은 번호가 있습니다.
 */
export const ADSENSE_CLIENT = "ca-pub-5635937430982980";

/** 주소의 ? 뒤 값에서 언어를 꺼냅니다. 같은 이름이 여러 번 오면(배열) 첫 번째만 봅니다 */
export function localeFromQuery(value: string | string[] | undefined): Locale | null {
  return parseLocale(Array.isArray(value) ? value[0] : value);
}

/** 이 언어로 된 페이지 제목·설명·미리보기 정보 */
export function shareMetadata(locale: Locale = DEFAULT_LOCALE): Metadata {
  // 미리보기 글자는 메신저 서버가 그대로 가져가므로, 줄바꿈 표시 없는 원래 글자를 씁니다
  const t = getPlainMessages(locale);
  return {
    title: t.appName,
    description: t.tagline,
    openGraph: {
      type: "website",
      siteName: t.appName,
      title: t.appName,
      description: t.tagline,
      // 미리보기를 읽는 쪽에 "이 문구는 몇 나라 말"인지 알려 줍니다 (예: ko_KR)
      locale: { ja: "ja_JP", ko: "ko_KR", en: "en_US", zh: "zh_CN", "zh-TW": "zh_TW" }[locale],
      images: [SHARE_IMAGE],
    },
    // 큰 그림으로 보여 달라는 표시 (X·일부 메신저가 참고합니다)
    twitter: { card: "summary_large_image", title: t.appName, description: t.tagline, images: [SHARE_IMAGE] },
    // <meta name="google-adsense-account"> : AdSense 사이트 확인용 표시 (광고 코드가 아니라서 화면·성능에 영향 없음)
    // ⚠️ 여기에 두는 이유: page.tsx가 이 함수로 metadata를 새로 만들어도 이 표시가 빠지지 않게 하려고
    other: { "google-adsense-account": ADSENSE_CLIENT },
  };
}

/**
 * 스토리 편지 링크(/to/코드)의 미리보기: "○○님에게 편지를 써 주세요" (안 B, 12.3)
 * 받는 사람을 못 찾으면 기본 미리보기를 씁니다.
 */
export function guestShareMetadata(locale: Locale = DEFAULT_LOCALE, recipientName: string | null): Metadata {
  const base = shareMetadata(locale);
  if (!recipientName) return base;
  const t = getPlainMessages(locale);
  const title = t.guestShareTitle.replace("{name}", recipientName);
  const description = t.guestShareDesc.replace("{name}", recipientName);
  return {
    ...base,
    title,
    description,
    openGraph: { ...base.openGraph, title, description },
    twitter: { ...base.twitter, title, description },
  };
}
