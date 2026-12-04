// 약관·개인정보처리방침·문의하기 페이지가 함께 쓰는 값을 한곳에 모았습니다. (12.4)
//
// ⚠️ 운영자 정보(OPERATOR)는 사용자에게 받아 채워야 합니다. 비어 있으면 화면에 "준비 중"으로 보입니다.
//    정식 운영 전에 꼭 채우세요 (이름·문의 메일·분쟁 시 적용할 법).
// 💡 약관 본문 글은 i18n/legal.ts 에 있습니다 (일본어·한국어)

/** 페이지 주소 */
export const TERMS_PATH = "/terms";
export const PRIVACY_PATH = "/privacy";
export const CONTACT_PATH = "/contact";

/** 약관·개인정보처리방침을 마지막으로 고친 날 (글을 고치면 함께 바꿉니다) */
export const POLICY_UPDATED = "2026-12-04";

/**
 * 운영자 정보 — TODO: 사용자에게 받아 채우기 (12.4 기준 비어 있음)
 *  - name: 운영자 이름 (개인 이름 또는 팀·서비스 운영 이름)
 *  - email: 문의·개인정보 요청을 받을 메일 주소
 *  - governingLaw: 분쟁 때 적용할 법과 법원. 예) { ja: "日本法・東京地方裁判所", ko: "일본법·도쿄 지방법원" }
 */
export const OPERATOR: { name: string; email: string; governingLaw: { ja: string; ko: string } } = {
  name: "",
  email: "",
  governingLaw: { ja: "", ko: "" },
};

/** 앱에 쓴 공개 소재 하나 (만든 사람 표시) */
export type Credit = {
  /** 무엇에 썼는지 (ja·ko) */
  usedFor: { ja: string; ko: string };
  title: string;
  author: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  /** 원본에서 바꾼 점 (CC BY는 바꿨으면 바꿨다고 적어야 합니다) */
  changes?: { ja: string; ko: string };
};

/**
 * 앱에 쓴 공개 소재 목록. 근거: public/models/*\/LICENSE.txt, public/emotes/LICENSE.txt, app/fonts/README.md, app/layout.tsx
 * 💡 CC0(퍼블릭 도메인)은 표시 의무가 없지만 고마움의 뜻으로 함께 적습니다.
 *    CC BY 3.0(산타)과 MIT(감정표현 아이콘)·OFL(글꼴)은 표시가 조건입니다.
 */
export const CREDITS: Credit[] = [
  {
    usedFor: { ja: "屋根のサンタ（3D）", ko: "지붕 위 산타 (3D)" },
    title: "Low Poly Santa",
    author: "davidjames",
    sourceUrl: "https://blendswap.com/blend/12323",
    license: "CC BY 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
    changes: {
      ja: "腕のポーズ変更（手を振る形）、テクスチャ縮小、glTF形式へ変換",
      ko: "팔 자세 변경(손 흔들기), 그림 크기 줄임, glTF 형식으로 변환",
    },
  },
  {
    usedFor: { ja: "家・街灯・飾りなど（3D）", ko: "집·가로등·장식 등 (3D)" },
    title: "Holiday Kit",
    author: "Kenney",
    sourceUrl: "https://kenney.nl/assets/holiday-kit",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  {
    usedFor: { ja: "プレゼント・飾り（3D）", ko: "선물·장식 (3D)" },
    title: "KayKit : Holiday Bits",
    author: "Kay Lousberg",
    sourceUrl: "https://kaylousberg.itch.io/holiday-bits",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  {
    usedFor: { ja: "花火の光", ko: "불꽃놀이 빛" },
    title: "Particle Pack",
    author: "Kenney",
    sourceUrl: "https://kenney.nl/assets/particle-pack",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  {
    usedFor: { ja: "エモートのアイコン", ko: "감정표현 아이콘" },
    title: "Fluent Emoji",
    author: "Microsoft Corporation",
    sourceUrl: "https://github.com/microsoft/fluentui-emoji",
    license: "MIT",
    licenseUrl: "https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE",
    changes: { ja: "一部アイコンの袖の色を変更", ko: "일부 아이콘의 소매 색 변경" },
  },
  {
    usedFor: { ja: "韓国語フォント", ko: "한국어 글꼴" },
    title: "NanumSquareRound",
    author: "NAVER Corporation",
    sourceUrl: "https://hangeul.naver.com/font",
    license: "SIL OFL 1.1",
    licenseUrl: "https://openfontlicense.org/",
  },
  {
    usedFor: { ja: "日本語フォント", ko: "일본어 글꼴" },
    title: "Zen Maru Gothic",
    author: "Yoshimichi Ohira",
    sourceUrl: "https://fonts.google.com/specimen/Zen+Maru+Gothic",
    license: "SIL OFL 1.1",
    licenseUrl: "https://openfontlicense.org/",
  },
];
