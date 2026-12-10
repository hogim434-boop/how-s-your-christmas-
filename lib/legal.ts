// 약관·개인정보처리방침·문의하기 페이지가 함께 쓰는 값을 한곳에 모았습니다. (12.4)
//
// ⚠️ 운영자 정보(OPERATOR) 중 "분쟁 때 적용할 법"은 아직 비어 있어 화면에 "준비 중"으로 보입니다. 정식 운영 전에 채우세요.
// 💡 약관 본문 글은 i18n/legal.ts 에 있습니다 (일본어·한국어·영어)

/** 페이지 주소 */
export const TERMS_PATH = "/terms";
export const PRIVACY_PATH = "/privacy";
export const CONTACT_PATH = "/contact";
/** 특정상거래법 표기(일본에서 인터넷으로 물건을 팔 때 꼭 있어야 하는 판매자 정보 페이지, 12.9) */
export const TOKUSHOHO_PATH = "/tokushoho";

/**
 * 판매자 정보 (특정상거래법 표기, 12.9)
 * ⚠️ name은 Stripe에 등록한 "법적 이름"과 같아야 합니다 (12.9 Stripe 본인 확인을 본명으로 다시 냄)
 * 💡 주소·전화번호는 "요청하면 바로 알려 드림"으로 적어 생략합니다 (특정상거래법 제11조 단서). 요청이 오면 메일로 바로 알려 줘야 합니다.
 */
export const SELLER = {
  name: { ja: "KIM HO（キム・ホ）", ko: "김호", en: "KIM HO" },
} as const;

/** 약관·개인정보처리방침을 마지막으로 고친 날 (글을 고치면 함께 바꿉니다) */
export const POLICY_UPDATED = "2026-12-09";

/**
 * 운영자 정보 (12.4 사용자 지정)
 *  - businessName: 상호 (서비스 운영 이름)
 *  - representative: 언어별 개발자 이름 (화면에는 "대표"가 아니라 "개발자"로, 12.4 사용자 요청)
 *  - privacyOfficer: 언어별 개인정보 보호책임자 (한 명)
 *  - email: 문의·개인정보 요청을 받는 메일 (서비스 전용 메일)
 *  - governingLaw: 분쟁 때 적용할 법과 법원 — TODO 사용자에게 받기. 비어 있으면 화면에 "준비 중"
 *    예) { ja: "日本法・東京地方裁判所", ko: "일본법·도쿄 지방법원", en: "the laws of Japan, with the Tokyo District Court as the court of jurisdiction" }
 */
export const OPERATOR = {
  businessName: "How's your Christmas",
  // 개발자는 언어마다 한 명 (12.4 사용자 지정)
  representative: { ja: "邦光仁", ko: "김호", en: "jin" },
  // 공동 대표: 한국어·일본어 화면에 적습니다 (12.4 사용자 지정, 본인 이름을 앞에). 빈 글자면 그 언어 화면에는 줄이 나오지 않습니다
  operatorLead: { ja: "邦光仁、イ・ウォンヒョ", ko: "김호, 이원효", en: "" },
  // 개인정보 보호책임자: 연락받을 사람은 한 명으로 (언어별)
  privacyOfficer: { ja: "邦光仁", ko: "김호", en: "jin" },
  email: "howsyourchristmas@gmail.com",
  governingLaw: { ja: "", ko: "", en: "" },
} as const satisfies {
  businessName: string;
  representative: { ja: string; ko: string; en: string };
  operatorLead: { ja: string; ko: string; en: string };
  privacyOfficer: { ja: string; ko: string; en: string };
  email: string;
  governingLaw: { ja: string; ko: string; en: string };
};

/** 앱에 쓴 공개 소재 하나 (만든 사람 표시) */
export type Credit = {
  /** 무엇에 썼는지 (ja·ko·en) */
  usedFor: { ja: string; ko: string; en: string };
  title: string;
  author: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  /** 원본에서 바꾼 점 (CC BY는 바꿨으면 바꿨다고 적어야 합니다) */
  changes?: { ja: string; ko: string; en: string };
};

/**
 * 앱에 쓴 공개 소재 목록. 근거: public/models/*\/LICENSE.txt, public/emotes/LICENSE.txt, app/fonts/README.md, app/layout.tsx
 * 💡 CC0(퍼블릭 도메인)은 표시 의무가 없지만 고마움의 뜻으로 함께 적습니다.
 *    MIT(감정표현 아이콘)·OFL(글꼴)은 표시가 조건입니다.
 *    (12.4: 지붕 위 산타(Low Poly Santa, CC BY 3.0)는 직접 만든 엘프로 바꿔서 목록에서 뺐습니다)
 */
export const CREDITS: Credit[] = [
  {
    usedFor: { ja: "家・街灯・飾りなど（3D）", ko: "집·가로등·장식 등 (3D)", en: "Houses, streetlights, decorations and more (3D)" },
    title: "Holiday Kit",
    author: "Kenney",
    sourceUrl: "https://kenney.nl/assets/holiday-kit",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  {
    usedFor: { ja: "プレゼント・飾り（3D）", ko: "선물·장식 (3D)", en: "Gifts and decorations (3D)" },
    title: "KayKit : Holiday Bits",
    author: "Kay Lousberg",
    sourceUrl: "https://kaylousberg.itch.io/holiday-bits",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  {
    usedFor: { ja: "花火の光", ko: "불꽃놀이 빛", en: "Firework sparkles" },
    title: "Particle Pack",
    author: "Kenney",
    sourceUrl: "https://kenney.nl/assets/particle-pack",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  {
    usedFor: { ja: "便箋のベルの音", ko: "편지지 벨 소리", en: "Bell sound on a letter paper" },
    title: "Bell #4",
    author: "Joseph SARDIN (BigSoundBank)",
    sourceUrl: "https://bigsoundbank.com/bell-4-s2116.html",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  },
  {
    usedFor: { ja: "エモートのアイコン", ko: "감정표현 아이콘", en: "Reaction icons" },
    title: "Fluent Emoji",
    author: "Microsoft Corporation",
    sourceUrl: "https://github.com/microsoft/fluentui-emoji",
    license: "MIT",
    licenseUrl: "https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE",
    changes: { ja: "一部アイコンの袖の色を変更", ko: "일부 아이콘의 소매 색 변경", en: "Changed the sleeve color of some icons" },
  },
  {
    usedFor: { ja: "韓国語フォント", ko: "한국어 글꼴", en: "Korean font" },
    title: "NanumSquareRound",
    author: "NAVER Corporation",
    sourceUrl: "https://hangeul.naver.com/font",
    license: "SIL OFL 1.1",
    licenseUrl: "https://openfontlicense.org/",
  },
  {
    usedFor: { ja: "日本語フォント", ko: "일본어 글꼴", en: "Japanese font" },
    title: "Zen Maru Gothic",
    author: "Yoshimichi Ohira",
    sourceUrl: "https://fonts.google.com/specimen/Zen+Maru+Gothic",
    license: "SIL OFL 1.1",
    licenseUrl: "https://openfontlicense.org/",
  },
];
