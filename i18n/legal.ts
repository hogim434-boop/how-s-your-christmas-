// 이용약관·개인정보처리방침 본문 (일본어·한국어·영어). 12.4 처음 작성, 같은 날 영어판 추가.
//
// 💡 글은 "제목 + 문단 + 목록" 묶음(섹션)의 배열로 적고, 화면은 components/legal/LegalPage.tsx 가 그립니다.
// 💡 개인정보처리방침은 지금 앱이 "실제로" 저장·전송하는 것만 적었습니다. 근거:
//    - 로그인 범위: lib/auth/kakaoUrls.ts·lineUrls.ts·googleUrls.ts (닉네임·사용자 번호만, 이메일 안 받음)
//    - 저장하는 표: types/database.ts (users·residents·villages·letters·guest_letters·couple_answers·story_links·story_share_events 등)
//    - 마을 밖 편지: lib/guest/send.ts (IP+브라우저 정보는 되돌릴 수 없는 값(해시)만 저장)
//    - 실시간 이동: lib/village/useLiveWalk.ts (같은 마을 주민에게 전달만, 저장 안 함)
//    - 통계·광고: app/layout.tsx (Vercel Web Analytics, X 광고 픽셀)
//    - 삭제: 마이그레이션 01·24 (사용자·마을을 지우면 딸린 기록이 함께 지워짐)
//    기능이 바뀌면(예: 카카오·LINE 알림 보내기 시작) 이 글도 함께 고쳐야 합니다.
// ⚠️ 법률 자문을 받은 글이 아닙니다. 정식 운영 전에 전문가 확인을 권합니다.

import { isChinese, type Locale } from "./messages";
import { withJaBreaks } from "./jaLineBreak";
import { CONTACT_PATH, OPERATOR } from "@/lib/legal";

export type LegalSection = {
  heading: string;
  /** 문단들 */
  paragraphs: string[];
  /** 문단 아래 점 목록 (없어도 됨) */
  items?: string[];
};

export type LegalDoc = {
  title: string;
  intro: string;
  sections: LegalSection[];
};

/** 약관 본문이 있는 언어. 중국어(간체·번체)는 약관 본문을 따로 번역하지 않고 영어판을 보여 줍니다 (12.14 사용자 결정) */
export type DocLocale = Exclude<Locale, "zh" | "zh-TW">;

/** 약관 본문·운영자 이름처럼 "법률 문서용 글자"를 고를 때 쓰는 언어. 중국어 화면이면 영어 */
export function docLocale(locale: Locale): DocLocale {
  return isChinese(locale) ? "en" : locale;
}

/** 비어 있는 운영자 정보는 "준비 중"으로 보여 줍니다 */
function filled(value: string, locale: DocLocale): string {
  return value.trim() || { ja: "（準備中）", ko: "(준비 중)", en: "(to be announced)" }[locale];
}

/**
 * 문의처 줄: 운영(상호·대표) + 메일 + 문의하기 페이지
 * privacy가 true면 한국 개인정보보호법의 "개인정보 보호책임자" 줄을 더합니다 (연락받을 한 명, lib/legal.ts의 privacyOfficer)
 */
function contactLines(locale: DocLocale, privacy = false): string[] {
  const rep = OPERATOR.representative[locale];
  const officer = OPERATOR.privacyOfficer[locale];
  // 공동 대표가 있으면 "공동 대표: 김호, 이원효 / 개발자: 김호" (일본어: "共同代表：邦光仁、イ・ウォンヒョ／開発：邦光仁")
  const lead = OPERATOR.operatorLead[locale];
  const email = filled(OPERATOR.email, locale);
  if (locale === "en") {
    return [
      `Operator: ${OPERATOR.businessName} (${lead ? `Co-representatives: ${lead} / Developer: ${rep}` : `Developer: ${rep}`})`,
      ...(privacy ? [`Privacy contact: ${officer}`] : []),
      `Email: ${email}`,
      `Contact page: ${CONTACT_PATH}`,
    ];
  }
  return locale === "ja"
    ? [
        `運営：${OPERATOR.businessName}（${lead ? `共同代表：${lead}／開発：${rep}` : `開発：${rep}`}）`,
        ...(privacy ? [`個人情報の取扱いの責任者：${officer}`] : []),
        `メール：${email}`,
        `お問い合わせページ：${CONTACT_PATH}`,
      ]
    : [
        `운영: ${OPERATOR.businessName} (${lead ? `공동 대표: ${lead} / 개발자: ${rep}` : `개발: ${rep}`})`,
        ...(privacy ? [`개인정보 보호책임자: ${officer}`] : []),
        `메일: ${email}`,
        `문의하기 페이지: ${CONTACT_PATH}`,
      ];
}

function termsJa(): LegalDoc {
  return {
    title: "利用規約",
    intro:
      "この利用規約（以下「本規約」）は、「How's your Christmas」（以下「本サービス」）の利用条件を定めるものです。本サービスを利用した方は、本規約に同意したものとみなします。",
    sections: [
      {
        heading: "第1条（本サービスについて）",
        paragraphs: [
          "本サービスは、友達や恋人と小さな3Dの村をつくり、クリスマスまで手紙を書き合ったり、ツリーを飾ったりして過ごすための無料のウェブサービスです。",
          "クリスマスの季節に合わせたサービスのため、手紙を開ける日・書ける期間など一部の機能には期限があります。",
        ],
      },
      {
        heading: "第2条（アカウント）",
        paragraphs: [
          "本サービスには、カカオ・LINE・Googleのいずれかのアカウントでログインします。ログインに使うアカウントは、ご本人が管理してください。",
          "ログイン先のアカウントの利用には、各社の利用規約が適用されます。",
        ],
      },
      {
        heading: "第3条（投稿した内容）",
        paragraphs: [
          "手紙・ニックネーム・村の名前・質問への回答など、利用者が書いた内容の権利は、書いた本人に残ります。",
          "運営者は、本サービスを提供するため（保存・相手への表示・画面の画像化など）に必要な範囲でのみ、その内容を使います。",
          "書いた内容については、書いた本人が責任を負います。",
        ],
      },
      {
        heading: "第4条（禁止事項）",
        paragraphs: ["次のことをしてはいけません。"],
        items: [
          "他人を傷つける、脅す、差別する、嫌がらせをする内容を書くこと",
          "他人の個人情報（住所・電話番号など）を本人の許可なく書くこと",
          "他人になりすますこと、他人のアカウントを使うこと",
          "法律や公序良俗に反すること、犯罪につながること",
          "広告・宣伝・勧誘のために使うこと",
          "サーバーに負荷をかける行為や、不正なアクセス・プログラムによる自動操作",
          "その他、運営者が不適切だと判断すること",
        ],
      },
      {
        heading: "第5条（内容の削除・利用の制限）",
        paragraphs: [
          "禁止事項にあたる内容や行為を見つけた場合、運営者は事前の連絡なく、その内容を削除したり、本サービスの利用を制限したりすることがあります。",
        ],
      },
      {
        heading: "第6条（サービスの変更・停止・終了）",
        paragraphs: [
          "運営者は、事前の連絡なく本サービスの内容を変更したり、点検・障害などのために一時停止したりすることがあります。",
          "運営者は、本サービスを終了することがあります。終了するときは、できるだけ前もって本サービス内でお知らせします。",
        ],
      },
      {
        heading: "第7条（免責）",
        paragraphs: [
          "運営者は、本サービスが常に止まらずに動くこと、データが失われないことを保証するものではありません。",
          "本サービスの利用によって生じた損害について、運営者は、運営者の故意または重大な過失による場合を除き、責任を負いません。",
          "利用者どうしのトラブルは、当事者の間で解決してください。",
        ],
      },
      {
        heading: "第8条（規約の変更）",
        paragraphs: ["運営者は、必要に応じて本規約を変更することがあります。変更後の規約は、このページに載せた時から効力を持ちます。"],
      },
      {
        heading: "第9条（準拠法・管轄）",
        paragraphs: [`本規約は、${filled(OPERATOR.governingLaw.ja, "ja")}に従って解釈されます。`],
      },
      {
        heading: "お問い合わせ",
        paragraphs: ["本規約についてのご質問は、下記までご連絡ください。"],
        items: contactLines("ja"),
      },
    ],
  };
}

function termsKo(): LegalDoc {
  return {
    title: "이용약관",
    intro:
      "이 이용약관(이하 \"약관\")은 \"How's your Christmas\"(이하 \"서비스\")의 이용 조건을 정합니다. 서비스를 이용하면 이 약관에 동의한 것으로 봅니다.",
    sections: [
      {
        heading: "제1조 (서비스 소개)",
        paragraphs: [
          "이 서비스는 친구·연인과 작은 3D 마을을 만들어 크리스마스까지 편지를 주고받고 트리를 꾸미며 지내는 무료 웹 서비스입니다.",
          "크리스마스 시즌에 맞춘 서비스라서, 편지를 여는 날·쓸 수 있는 기간 등 일부 기능에는 기한이 있습니다.",
        ],
      },
      {
        heading: "제2조 (계정)",
        paragraphs: [
          "이 서비스는 카카오·LINE·구글 중 하나의 계정으로 로그인합니다. 로그인에 쓰는 계정은 본인이 관리해 주세요.",
          "로그인에 쓰는 각 회사 계정의 이용에는 그 회사의 약관이 적용됩니다.",
        ],
      },
      {
        heading: "제3조 (이용자가 쓴 내용)",
        paragraphs: [
          "편지·닉네임·마을 이름·질문 답변 등 이용자가 쓴 내용의 권리는 쓴 사람에게 있습니다.",
          "운영자는 서비스를 제공하는 데 필요한 범위(저장, 상대에게 보여 주기, 화면을 이미지로 만들기 등)에서만 그 내용을 씁니다.",
          "쓴 내용에 대한 책임은 쓴 사람에게 있습니다.",
        ],
      },
      {
        heading: "제4조 (금지 행위)",
        paragraphs: ["다음 행위를 해서는 안 됩니다."],
        items: [
          "다른 사람을 상처 주거나, 위협하거나, 차별하거나, 괴롭히는 내용 쓰기",
          "다른 사람의 개인정보(주소·전화번호 등)를 허락 없이 쓰기",
          "다른 사람인 척하기, 다른 사람의 계정 쓰기",
          "법률이나 공공질서에 어긋나는 행위, 범죄와 이어지는 행위",
          "광고·홍보·권유 목적으로 쓰기",
          "서버에 부담을 주는 행위, 부정한 접근, 프로그램을 이용한 자동 조작",
          "그 밖에 운영자가 부적절하다고 판단하는 행위",
        ],
      },
      {
        heading: "제5조 (내용 삭제·이용 제한)",
        paragraphs: ["금지 행위에 해당하는 내용이나 행동을 발견하면, 운영자는 미리 알리지 않고 그 내용을 지우거나 서비스 이용을 제한할 수 있습니다."],
      },
      {
        heading: "제6조 (서비스 변경·중단·종료)",
        paragraphs: [
          "운영자는 미리 알리지 않고 서비스 내용을 바꾸거나, 점검·장애 때문에 잠시 멈출 수 있습니다.",
          "운영자는 서비스를 종료할 수 있습니다. 종료할 때는 가능한 한 미리 서비스 안에서 알립니다.",
        ],
      },
      {
        heading: "제7조 (책임의 한계)",
        paragraphs: [
          "운영자는 서비스가 항상 멈추지 않고 동작하거나 데이터가 사라지지 않는 것을 보장하지 않습니다.",
          "서비스 이용으로 생긴 손해에 대해, 운영자의 고의 또는 중대한 과실이 아닌 한 운영자는 책임지지 않습니다.",
          "이용자끼리의 분쟁은 당사자끼리 해결해 주세요.",
        ],
      },
      {
        heading: "제8조 (약관 변경)",
        paragraphs: ["운영자는 필요하면 이 약관을 바꿀 수 있습니다. 바뀐 약관은 이 페이지에 올린 때부터 효력이 있습니다."],
      },
      {
        heading: "제9조 (준거법·관할)",
        paragraphs: [`이 약관은 ${filled(OPERATOR.governingLaw.ko, "ko")}에 따라 해석합니다.`],
      },
      {
        heading: "문의",
        paragraphs: ["약관에 관한 질문은 아래로 연락해 주세요."],
        items: contactLines("ko"),
      },
    ],
  };
}

function privacyJa(): LegalDoc {
  return {
    title: "プライバシーポリシー",
    intro:
      "「How's your Christmas」（以下「本サービス」）の運営者は、利用者の個人情報を次のとおり取り扱います。本サービスは、サービスに必要な最小限の情報だけを集めるようにしています。",
    sections: [
      {
        heading: "1. 集める情報",
        paragraphs: ["本サービスが集める情報は次のとおりです。"],
        items: [
          "ログイン情報：カカオ・LINE・Googleから受け取る、各社の利用者番号とニックネーム（名前）。メールアドレス・電話番号・プロフィール写真は受け取りません。",
          "サービスの中で書いたり選んだりしたもの：村の名前、村ごとのニックネーム、キャラクターの着せ替え、手紙の内容と便箋、ペア村の質問への回答、ツリー飾りのデザイン。",
          "村の外の人が書く手紙（ストーリーのリンクから）：書いた人が入力した名前と手紙の内容。続けて大量に送られるのを防ぐため、IPアドレスとブラウザ情報を元に戻せない形（ハッシュ値）に変えたものだけを保存し、元のIPアドレスは保存しません。",
          "利用の記録：登録日時、登録のきっかけ（招待リンクかどうか）、村に入った日時、ストーリー共有ボタンを押した記録、村ごとの写真保存の回数。",
          "お問い合わせ：種類、内容、返信用メールアドレス（入力した場合のみ）、ログイン中ならその利用者番号、上と同じハッシュ値。",
          "有料便箋の購入：購入した日時・金額・通貨・決済番号。カード番号などの支払い情報は決済会社（Stripe）が扱い、本サービスは受け取りません。",
        ],
      },
      {
        heading: "2. 保存しない情報",
        paragraphs: [
          "村の中でのキャラクターの位置やエモートは、同じ村の住人の画面にその場で伝えるだけで、保存しません。",
          "言語・空のモード・書きかけの手紙などは、利用者のブラウザの中（ローカルストレージ）にだけ保存します。ログイン状態を保つためにクッキーを使います。",
        ],
      },
      {
        heading: "3. 使う目的",
        paragraphs: [],
        items: [
          "ログインと本人の確認",
          "村・手紙・回答など本サービスの機能を提供するため",
          "迷惑行為・連続投稿を防ぐため",
          "お問い合わせに答えるため",
          "利用状況を把握してサービスを良くするため、広告の効果を測るため",
          "サイトに広告を表示するため",
          "有料便箋の販売と代金の決済のため",
        ],
      },
      {
        heading: "4. ほかの人に見えるもの",
        paragraphs: [
          "ニックネーム・キャラクター・ツリーの飾りは、同じ村の住人に見えます。手紙は受け取った人だけが読めます。村の外の人が書いた手紙は、受け取った人だけが読めます。",
          "法律に基づく場合を除き、本人の同意なく個人情報を第三者に提供しません。",
        ],
      },
      {
        heading: "5. 外部サービスの利用（委託・国外での保存）",
        paragraphs: ["本サービスは、次の外部サービスを使っています。これらのサービスのサーバー（日本国外を含みます）で情報が処理・保存されることがあります。"],
        items: [
          "Supabase（データベース・ログイン）",
          "Vercel（サイトの配信、アクセス統計 Vercel Web Analytics）",
          "Kakao・LINE・Google（ログイン）",
          "X Corp.（Xの広告ピクセル：広告を見て来た人の訪問や村づくりなどを広告効果としてXに送ります。Xがクッキーを使うことがあります）",
          "Stripe（有料便箋の決済。一部の国・地域では、Stripeが販売者として税金の計算・納付を行います）",
          "Google（広告配信 Google AdSense）：Googleなどの第三者配信事業者は、クッキーを使って、利用者がこのサイトやほかのサイトを過去に訪れた情報をもとに広告を表示します。パーソナライズ広告は Google の広告設定（https://adssettings.google.com）で無効にできます。詳しくは https://policies.google.com/technologies/ads をご覧ください",
        ],
      },
      {
        heading: "6. 保存する期間と削除",
        paragraphs: [
          "情報は本サービスを運営する間保存します。村を削除すると、その村の住人・手紙・回答・飾りなどの記録もいっしょに削除されます。",
          "アカウントは、村のメニューの「アカウント削除」からいつでも自分で削除できます。削除するとキャラクター・送った手紙・届いた手紙などの情報もいっしょに削除され、自分が作った村はほかの住民に引き継がれます（ほかの住民がいない村は削除されます）。お問い合わせページからご連絡いただいた場合も、ご本人であることを確認したうえで、すみやかに削除します。",
        ],
      },
      {
        heading: "7. 利用者の権利",
        paragraphs: ["自分の情報の開示・訂正・削除・利用停止を求めることができます。お問い合わせページからご連絡ください。"],
      },
      {
        heading: "8. このポリシーの変更",
        paragraphs: ["必要に応じてこのポリシーを変更することがあります。変更後の内容は、このページに載せた時から効力を持ちます。"],
      },
      {
        heading: "9. お問い合わせ窓口",
        paragraphs: [],
        items: contactLines("ja", true),
      },
    ],
  };
}

function privacyKo(): LegalDoc {
  return {
    title: "개인정보처리방침",
    intro:
      "\"How's your Christmas\"(이하 \"서비스\") 운영자는 이용자의 개인정보를 아래와 같이 처리합니다. 이 서비스는 꼭 필요한 최소한의 정보만 모으도록 만들었습니다.",
    sections: [
      {
        heading: "1. 모으는 정보",
        paragraphs: ["서비스가 모으는 정보는 다음과 같습니다."],
        items: [
          "로그인 정보: 카카오·LINE·구글에서 받는 각 회사의 사용자 번호와 닉네임(이름). 이메일·전화번호·프로필 사진은 받지 않습니다.",
          "서비스 안에서 쓰거나 고른 것: 마을 이름, 마을별 닉네임, 캐릭터 꾸미기, 편지 내용과 편지지, 커플 마을 질문 답변, 트리 장식 디자인.",
          "마을 밖 사람이 쓰는 편지(스토리 링크): 쓴 사람이 적은 이름과 편지 내용. 연속으로 많이 보내는 것을 막기 위해 IP 주소와 브라우저 정보를 되돌릴 수 없는 값(해시)으로 바꾼 것만 저장하고, 원래 IP 주소는 저장하지 않습니다.",
          "이용 기록: 가입 시각, 가입 경로(초대 링크인지), 마을에 들어간 시각, 스토리 공유 버튼을 누른 기록, 마을별 사진 저장 횟수.",
          "문의: 종류, 내용, 답장 받을 메일(적은 경우만), 로그인 중이면 그 사용자 번호, 위와 같은 해시 값.",
          "유료 편지지 구매: 구매한 날짜와 시각, 금액, 통화, 결제 번호. 카드 번호 같은 결제 정보는 결제 회사(Stripe)가 다루며, 이 서비스는 받지 않습니다.",
        ],
      },
      {
        heading: "2. 저장하지 않는 정보",
        paragraphs: [
          "마을 안 캐릭터의 위치·감정표현은 같은 마을 주민 화면에 그때그때 전달만 하고 저장하지 않습니다.",
          "언어·하늘 모드·쓰던 편지 등은 이용자의 브라우저 안(로컬 저장소)에만 저장합니다. 로그인 상태를 유지하기 위해 쿠키를 씁니다.",
        ],
      },
      {
        heading: "3. 이용 목적",
        paragraphs: [],
        items: [
          "로그인과 본인 확인",
          "마을·편지·답변 등 서비스 기능 제공",
          "괴롭힘·연속 작성 방지",
          "문의에 답하기",
          "이용 현황을 파악해 서비스를 개선하고, 광고 효과를 측정하기",
          "사이트에 광고를 보여 주기",
          "유료 편지지를 팔고 대금을 결제하기",
        ],
      },
      {
        heading: "4. 다른 사람에게 보이는 것",
        paragraphs: [
          "닉네임·캐릭터·트리 장식은 같은 마을 주민에게 보입니다. 편지는 받은 사람만 읽을 수 있습니다. 마을 밖 사람이 쓴 편지도 받은 사람만 읽을 수 있습니다.",
          "법에 따른 경우를 빼고, 본인 동의 없이 개인정보를 제3자에게 제공하지 않습니다.",
        ],
      },
      {
        heading: "5. 외부 서비스 이용 (처리 위탁·국외 이전)",
        paragraphs: ["이 서비스는 아래 외부 서비스를 씁니다. 이 서비스들의 서버(국외 포함)에서 정보가 처리·저장될 수 있습니다."],
        items: [
          "Supabase (데이터베이스·로그인)",
          "Vercel (사이트 전송, 방문 통계 Vercel Web Analytics)",
          "Kakao·LINE·Google (로그인)",
          "X Corp. (X 광고 픽셀: 광고를 보고 온 사람의 방문·마을 만들기 등을 광고 효과로 X에 보냅니다. X가 쿠키를 쓸 수 있습니다)",
          "Stripe (유료 편지지 결제. 일부 나라·지역에서는 Stripe가 판매자로서 세금을 계산하고 납부합니다)",
          "Google (광고 게재 Google AdSense): Google 등 제3자 광고 업체는 쿠키를 써서, 이용자가 이 사이트나 다른 사이트를 전에 방문한 정보를 바탕으로 광고를 보여 줍니다. 맞춤 광고는 Google 광고 설정(https://adssettings.google.com)에서 끌 수 있습니다. 자세한 내용은 https://policies.google.com/technologies/ads 를 참고하세요",
        ],
      },
      {
        heading: "6. 보관 기간과 삭제",
        paragraphs: [
          "정보는 서비스를 운영하는 동안 보관합니다. 마을을 지우면 그 마을의 주민·편지·답변·장식 기록도 함께 지워집니다.",
          "계정은 마을 메뉴의 「계정 삭제」에서 언제든 직접 지울 수 있습니다. 지우면 캐릭터·보낸 편지·받은 편지 등의 정보도 함께 지워지고, 내가 만든 마을은 다른 주민에게 넘어갑니다(다른 주민이 없는 마을은 지워집니다). 문의하기 페이지로 연락해 주셔도 본인인지 확인한 뒤 바로 지웁니다.",
        ],
      },
      {
        heading: "7. 이용자의 권리",
        paragraphs: ["자기 정보의 열람·정정·삭제·처리 정지를 요청할 수 있습니다. 문의하기 페이지로 연락해 주세요."],
      },
      {
        heading: "8. 방침 변경",
        paragraphs: ["필요하면 이 방침을 바꿀 수 있습니다. 바뀐 내용은 이 페이지에 올린 때부터 효력이 있습니다."],
      },
      {
        heading: "9. 문의처",
        paragraphs: [],
        items: contactLines("ko", true),
      },
    ],
  };
}

// ── 영어판 (12.4) ──
// 💡 일본어 원문의 뜻을 그대로 옮기되, 영어권 웹 서비스 약관에서 흔히 쓰는 쉬운 표현으로 적었습니다.
//    조항 번호·목록 개수는 일본어·한국어와 똑같이 맞춥니다 (i18n/legal.test.ts가 검사).
function termsEn(): LegalDoc {
  return {
    title: "Terms of Service",
    intro:
      "These Terms of Service (the \"Terms\") set out the rules for using \"How's your Christmas\" (the \"Service\"). By using the Service, you agree to these Terms.",
    sections: [
      {
        heading: "1. About the Service",
        paragraphs: [
          "The Service is a free web service where you build a small 3D village with friends or a partner, write letters to each other and decorate a tree together until Christmas.",
          "Because the Service is built around the Christmas season, some features have time limits, such as the day letters open and the period when letters can be written.",
        ],
      },
      {
        heading: "2. Accounts",
        paragraphs: [
          "You log in to the Service with a Kakao, LINE or Google account. Please keep the account you use to log in secure.",
          "Your use of each of those accounts is governed by that company's own terms.",
        ],
      },
      {
        heading: "3. Your Content",
        paragraphs: [
          "You keep the rights to what you write in the Service, including letters, nicknames, village names and answers to questions.",
          "We use your content only as needed to provide the Service (for example, to store it, show it to the people you send it to, or turn a screen into an image).",
          "You are responsible for what you write.",
        ],
      },
      {
        heading: "4. Prohibited Conduct",
        paragraphs: ["You must not do any of the following:"],
        items: [
          "Write anything that hurts, threatens, discriminates against or harasses others",
          "Post someone else's personal information (such as their address or phone number) without their permission",
          "Pretend to be someone else, or use someone else's account",
          "Break the law, act against public order and morals, or do anything connected to a crime",
          "Use the Service for advertising, promotion or solicitation",
          "Put excessive load on our servers, access the Service without authorization, or operate it automatically with a program",
          "Anything else we reasonably consider inappropriate",
        ],
      },
      {
        heading: "5. Removing Content and Restricting Use",
        paragraphs: [
          "If we find content or behavior that falls under Prohibited Conduct, we may remove the content or restrict your use of the Service without notice.",
        ],
      },
      {
        heading: "6. Changes, Suspension and Termination of the Service",
        paragraphs: [
          "We may change the Service without notice, or pause it temporarily for maintenance or because of technical problems.",
          "We may end the Service. If we do, we will try to announce it in the Service as early as we can.",
        ],
      },
      {
        heading: "7. Disclaimer",
        paragraphs: [
          "We do not guarantee that the Service will always run without interruption or that data will never be lost.",
          "We are not liable for any damage caused by using the Service, except where it results from our intentional misconduct or gross negligence.",
          "Please resolve any disputes between users among yourselves.",
        ],
      },
      {
        heading: "8. Changes to These Terms",
        paragraphs: ["We may update these Terms when needed. The updated Terms take effect when they are posted on this page."],
      },
      {
        heading: "9. Governing Law and Jurisdiction",
        paragraphs: [`These Terms are governed by ${filled(OPERATOR.governingLaw.en, "en")}.`],
      },
      {
        heading: "Contact",
        paragraphs: ["If you have any questions about these Terms, please contact us:"],
        items: contactLines("en"),
      },
    ],
  };
}

function privacyEn(): LegalDoc {
  return {
    title: "Privacy Policy",
    intro:
      "This policy explains how the operator of \"How's your Christmas\" (the \"Service\") handles your personal information. We only collect the minimum information the Service needs.",
    sections: [
      {
        heading: "1. Information We Collect",
        paragraphs: ["We collect the following information:"],
        items: [
          "Login information: the user ID and nickname (name) we receive from Kakao, LINE or Google. We do not receive your email address, phone number or profile photo.",
          "What you write or choose in the Service: village names, your nickname in each village, your character's outfit, the content and stationery of your letters, your answers in a couple's village, and tree ornament designs.",
          "Letters from people outside the village (through your Story link): the name the writer enters and the letter itself. To stop people from sending too many letters in a row, we store only an irreversible value (a hash) made from the IP address and browser information. We never store the original IP address.",
          "Usage records: when you signed up, how you signed up (whether through an invite link), when you joined a village, when you tapped the Story share button, and how many times photos were saved in each village.",
          "Inquiries: the category, the message, a reply email address (only if you enter one), your user ID if you are logged in, and the same kind of hash value described above.",
          "Purchases of premium stationery: the date and time, amount, currency and payment ID. Card numbers and other payment details are handled by our payment processor (Stripe); we never receive them.",
        ],
      },
      {
        heading: "2. Information We Don't Store",
        paragraphs: [
          "Your character's position and reactions in a village are passed in real time to the other residents' screens, but are not stored.",
          "Your language, sky mode, unfinished letters and similar settings are stored only in your own browser (local storage). We use cookies to keep you logged in.",
        ],
      },
      {
        heading: "3. How We Use Information",
        paragraphs: [],
        items: [
          "To log you in and confirm who you are",
          "To provide the Service's features, such as villages, letters and answers",
          "To prevent harassment and spam",
          "To reply to your inquiries",
          "To understand how the Service is used so we can improve it, and to measure how well our ads work",
          "To show ads on the website",
          "To sell premium stationery and process payments",
        ],
      },
      {
        heading: "4. What Others Can See",
        paragraphs: [
          "Your nickname, character and tree ornaments are visible to residents of the same village. Only the recipient can read a letter. Letters from people outside the village can also be read only by the recipient.",
          "We do not share your personal information with third parties without your consent, except where required by law.",
        ],
      },
      {
        heading: "5. Third-Party Services (Processing and International Transfers)",
        paragraphs: [
          "The Service uses the third-party services below. Your information may be processed and stored on their servers, including servers outside your country.",
        ],
        items: [
          "Supabase (database and login)",
          "Vercel (website hosting and visitor statistics via Vercel Web Analytics)",
          "Kakao, LINE and Google (login)",
          "X Corp. (X ad pixel: sends visits and actions such as creating a village by people who came from our ads to X, to measure ad results. X may use cookies)",
          "Stripe (payments for premium stationery. In some countries and regions, Stripe acts as the seller and calculates and pays the taxes)",
          "Google (ads via Google AdSense): third-party vendors, including Google, use cookies to serve ads based on your prior visits to this website or other websites. You can opt out of personalized advertising in Google Ads Settings (https://adssettings.google.com). Learn more at https://policies.google.com/technologies/ads",
        ],
      },
      {
        heading: "6. How Long We Keep Information and Deletion",
        paragraphs: [
          "We keep information while the Service is running. When a village is deleted, its records, including residents, letters, answers and decorations, are deleted with it.",
          "You can delete your account at any time from “Delete account” in the village menu. This also deletes your information, including your character and the letters you sent and received. Villages you created pass to another resident (villages with no other residents are deleted). You can also contact us through the contact page, and we will delete it promptly after confirming your identity.",
        ],
      },
      {
        heading: "7. Your Rights",
        paragraphs: [
          "You can ask us to show, correct or delete your information, or to stop using it. Please contact us through the contact page.",
        ],
      },
      {
        heading: "8. Changes to This Policy",
        paragraphs: ["We may update this policy when needed. The updated policy takes effect when it is posted on this page."],
      },
      {
        heading: "9. Contact",
        paragraphs: [],
        items: contactLines("en", true),
      },
    ],
  };
}

/**
 * 언어에 맞는 이용약관·개인정보처리방침
 * 💡 일본어는 말마디 경계에 보이지 않는 줄바꿈 자리를 넣습니다 (i18n/jaLineBreak.ts, 아이폰에서 낱말 중간이 잘리지 않게)
 */
export function legalDocs(locale: Locale): { terms: LegalDoc; privacy: LegalDoc } {
  // 중국어 화면도 약관 본문은 영어판 (docLocale)
  if (locale === "en" || isChinese(locale)) return { terms: termsEn(), privacy: privacyEn() };
  return locale === "ko" ? { terms: termsKo(), privacy: privacyKo() } : { terms: withJaBreaks(termsJa()), privacy: withJaBreaks(privacyJa()) };
}

/**
 * 약관·문의하기 화면과 메뉴·로그인 화면 링크에 쓰는 짧은 문구
 * 💡 약관 화면 전용 문구라 messages.ts와 따로 둡니다. 세 언어(ja·ko·en)가 같은 키를 갖도록 아래에서 타입으로 검사합니다.
 */
const LEGAL_UI = {
  ja: {
    terms: "利用規約",
    privacy: "プライバシーポリシー",
    contact: "お問い合わせ",
    tokushoho: "特定商取引法に基づく表記",
    /** 메뉴 한 줄 이름 */
    menuTerms: "利用規約・プライバシー",
    back: "戻る",
    updated: "最終更新日：{date}",
    toc: "目次",
    operatorTitle: "運営者情報",
    operatorName: "名称",
    operatorRep: "開発者",
    operatorLead: "共同代表",
    operatorEmail: "メール",
    effective: "施行日：{date}",
    enforceTerms: "附則：本規約は{date}から施行します。",
    enforcePrivacy: "附則：本ポリシーは{date}から施行します。",
    backToTop: "上へ戻る",
    sentStamp: "送信済",
    creditsHeading: "使用している素材",
    creditsIntro: "本サービスは、次の方々が公開している素材を使わせていただいています。",
    creditChanges: "変更点：{changes}",
    contactIntro: "不具合・ご意見・アカウント削除のご依頼などは、こちらからお送りください。",
    contactCategory: "種類",
    contactCategories: { bug: "不具合", idea: "ご意見", account: "アカウント・削除", other: "その他" },
    contactCategoryHints: { bug: "動かない・表示がおかしい", idea: "こうなったらうれしい", account: "ログイン・データの削除", other: "それ以外のこと" },
    contactReplyNote: "メールアドレスを書いてくれた方には、内容を確認してメールでお返事します。",
    contactDirect: "メールで直接送ることもできます",
    contactMessage: "内容",
    contactMessagePlaceholder: "できるだけ詳しく教えてください（使っている機種・ブラウザなど）",
    contactEmail: "返信用メールアドレス（任意）",
    contactEmailHint: "返信が必要なときだけ入力してください。お問い合わせへの対応にだけ使います。",
    contactAgree: "送信すると、{privacy}に沿って内容が保存されます。",
    contactSend: "送信する",
    contactSending: "送信中…",
    contactSentTitle: "送信しました",
    contactSentDesc: "お問い合わせありがとうございます。内容を確認します。",
    contactSendAnother: "もう一度送る",
    contactHome: "トップへ",
    contactErrors: {
      empty: "内容を入力してください",
      too_long: "内容は2000文字までです",
      bad_email: "メールアドレスの形を確認してください",
      invalid: "入力内容を確認してください",
      rate_limited: "短い時間に送信が多すぎます。しばらくしてからお試しください",
      failed: "送信できませんでした。しばらくしてからお試しください",
    },
  },
  ko: {
    terms: "이용약관",
    privacy: "개인정보처리방침",
    contact: "문의하기",
    tokushoho: "특정상거래법에 따른 표기",
    menuTerms: "이용약관·개인정보처리방침",
    back: "뒤로",
    updated: "마지막 수정일: {date}",
    toc: "목차",
    operatorTitle: "운영자 정보",
    operatorName: "상호",
    operatorRep: "개발자",
    operatorLead: "공동 대표",
    operatorEmail: "메일",
    effective: "시행일: {date}",
    enforceTerms: "부칙: 이 약관은 {date}부터 시행합니다.",
    enforcePrivacy: "부칙: 이 방침은 {date}부터 시행합니다.",
    backToTop: "맨 위로",
    sentStamp: "보냄",
    creditsHeading: "사용한 공개 소재",
    creditsIntro: "이 서비스는 아래 분들이 공개한 소재를 사용합니다.",
    creditChanges: "바꾼 점: {changes}",
    contactIntro: "오류·의견·계정 삭제 요청 등은 여기로 보내 주세요.",
    contactCategory: "종류",
    contactCategories: { bug: "오류", idea: "의견", account: "계정·삭제", other: "기타" },
    contactCategoryHints: { bug: "안 되거나 이상하게 보여요", idea: "이렇게 되면 좋겠어요", account: "로그인·데이터 삭제", other: "그 밖의 이야기" },
    contactReplyNote: "메일을 적어 주신 분께는 내용을 확인한 뒤 메일로 답장해요.",
    contactDirect: "메일로 직접 보낼 수도 있어요",
    contactMessage: "내용",
    contactMessagePlaceholder: "되도록 자세히 알려 주세요 (쓰는 기기·브라우저 등)",
    contactEmail: "답장 받을 메일 (선택)",
    contactEmailHint: "답장이 필요할 때만 적어 주세요. 문의에 답하는 데에만 씁니다.",
    contactAgree: "보내면 {privacy}에 따라 내용이 저장됩니다.",
    contactSend: "보내기",
    contactSending: "보내는 중…",
    contactSentTitle: "보냈습니다",
    contactSentDesc: "문의해 주셔서 고맙습니다. 내용을 확인하겠습니다.",
    contactSendAnother: "하나 더 보내기",
    contactHome: "처음 화면으로",
    contactErrors: {
      empty: "내용을 적어 주세요",
      too_long: "내용은 2000자까지입니다",
      bad_email: "메일 주소 모양을 확인해 주세요",
      invalid: "입력한 내용을 확인해 주세요",
      rate_limited: "짧은 시간에 너무 많이 보냈습니다. 잠시 뒤에 다시 해 주세요",
      failed: "보내지 못했습니다. 잠시 뒤에 다시 해 주세요",
    },
  },
  en: {
    terms: "Terms of Service",
    privacy: "Privacy Policy",
    contact: "Contact us",
    tokushoho: "Legal Notice",
    menuTerms: "Terms & Privacy",
    back: "Back",
    updated: "Last updated: {date}",
    toc: "Contents",
    operatorTitle: "Operator",
    operatorName: "Name",
    operatorRep: "Developer",
    operatorLead: "Co-representatives",
    operatorEmail: "Email",
    effective: "Effective date: {date}",
    enforceTerms: "These Terms take effect on {date}.",
    enforcePrivacy: "This policy takes effect on {date}.",
    backToTop: "Back to top",
    sentStamp: "Sent",
    creditsHeading: "Credits",
    creditsIntro: "The Service uses assets generously shared by the following creators.",
    creditChanges: "Changes: {changes}",
    contactIntro: "Send us bug reports, feedback, account deletion requests and anything else here.",
    contactCategory: "Topic",
    contactCategories: { bug: "Bug", idea: "Feedback", account: "Account", other: "Other" },
    contactCategoryHints: { bug: "Something's broken or looks wrong", idea: "It'd be nice if…", account: "Login or data deletion", other: "Anything else" },
    contactReplyNote: "If you leave your email, we'll read your message and reply by email.",
    contactDirect: "You can also email us directly",
    contactMessage: "Message",
    contactMessagePlaceholder: "Please tell us as much as you can (your device, browser, etc.)",
    contactEmail: "Reply email (optional)",
    contactEmailHint: "Only enter this if you'd like a reply. We'll use it only to answer your message.",
    contactAgree: "When you send this, your message is stored in line with our {privacy}.",
    contactSend: "Send",
    contactSending: "Sending…",
    contactSentTitle: "Message sent",
    contactSentDesc: "Thanks for reaching out! We'll take a look.",
    contactSendAnother: "Send another",
    contactHome: "Back to home",
    contactErrors: {
      empty: "Please enter a message",
      too_long: "Messages can be up to 2,000 characters",
      bad_email: "Please check your email address",
      invalid: "Please check what you entered",
      rate_limited: "You've sent too many messages in a short time. Please try again later",
      failed: "Couldn't send your message. Please try again later",
    },
  },
  // 중국어 간체 (12.14). 버튼·문의하기 화면 문구만 중국어이고, 약관 본문은 영어판을 보여 줍니다
  zh: {
    terms: "服务条款",
    privacy: "隐私政策",
    contact: "联系我们",
    tokushoho: "法律声明",
    menuTerms: "条款与隐私",
    back: "返回",
    updated: "最后更新：{date}",
    toc: "目录",
    operatorTitle: "运营方",
    operatorName: "名称",
    operatorRep: "开发者",
    operatorLead: "共同代表",
    operatorEmail: "邮箱",
    effective: "生效日期：{date}",
    enforceTerms: "本条款自{date}起生效。",
    enforcePrivacy: "本政策自{date}起生效。",
    backToTop: "回到顶部",
    sentStamp: "已发送",
    creditsHeading: "素材致谢",
    creditsIntro: "本服务使用了以下创作者慷慨分享的素材。",
    creditChanges: "改动：{changes}",
    contactIntro: "问题反馈、意见建议、账号注销申请等，都可以在这里告诉我们。",
    contactCategory: "类型",
    contactCategories: { bug: "问题", idea: "建议", account: "账号", other: "其他" },
    contactCategoryHints: { bug: "无法使用或显示异常", idea: "如果能这样就更好了", account: "登录或删除数据", other: "其他事项" },
    contactReplyNote: "留下邮箱的话，我们看过后会通过邮件回复你。",
    contactDirect: "也可以直接给我们发邮件",
    contactMessage: "内容",
    contactMessagePlaceholder: "请尽量写得详细一些（使用的设备、浏览器等）",
    contactEmail: "回复用邮箱（选填）",
    contactEmailHint: "需要回复时再填写。我们只会用它来回复你的留言。",
    contactAgree: "发送后，你填写的内容将按照{privacy}进行保存。",
    contactSend: "发送",
    contactSending: "发送中…",
    contactSentTitle: "已发送",
    contactSentDesc: "感谢你的留言！我们会认真查看。",
    contactSendAnother: "再发一条",
    contactHome: "回到首页",
    contactErrors: {
      empty: "请填写内容",
      too_long: "内容最多2000字",
      bad_email: "请检查邮箱地址",
      invalid: "请检查填写的内容",
      rate_limited: "短时间内发送次数过多，请稍后再试",
      failed: "发送失败，请稍后再试",
    },
  },
  // 중국어 번체·대만 (12.14). 간체와 같이 약관 본문은 영어판
  "zh-TW": {
    terms: "服務條款",
    privacy: "隱私權政策",
    contact: "聯絡我們",
    tokushoho: "法律聲明",
    menuTerms: "條款與隱私權",
    back: "返回",
    updated: "最後更新：{date}",
    toc: "目錄",
    operatorTitle: "營運者資訊",
    operatorName: "名稱",
    operatorRep: "開發者",
    operatorLead: "共同代表",
    operatorEmail: "電子郵件",
    effective: "生效日期：{date}",
    enforceTerms: "本條款自{date}起生效。",
    enforcePrivacy: "本政策自{date}起生效。",
    backToTop: "回到頂端",
    sentStamp: "已送出",
    creditsHeading: "素材致謝",
    creditsIntro: "本服務使用了以下創作者公開分享的素材。",
    creditChanges: "修改內容：{changes}",
    contactIntro: "問題回報、意見回饋、刪除帳號等，都可以在這裡告訴我們。",
    contactCategory: "類型",
    contactCategories: { bug: "問題", idea: "建議", account: "帳號", other: "其他" },
    contactCategoryHints: { bug: "無法使用或顯示異常", idea: "如果能這樣就更好了", account: "登入或刪除資料", other: "其他事項" },
    contactReplyNote: "留下電子郵件的話，我們看過後會用郵件回覆你。",
    contactDirect: "也可以直接寄信給我們",
    contactMessage: "內容",
    contactMessagePlaceholder: "請盡量寫詳細一點（使用的裝置、瀏覽器等）",
    contactEmail: "回覆用電子郵件（選填）",
    contactEmailHint: "需要回覆時再填寫。我們只會用來回覆你的訊息。",
    contactAgree: "送出後，你填寫的內容會依照{privacy}儲存。",
    contactSend: "送出",
    contactSending: "傳送中…",
    contactSentTitle: "已送出",
    contactSentDesc: "謝謝你的來信！我們會仔細查看。",
    contactSendAnother: "再寫一則",
    contactHome: "回到首頁",
    contactErrors: {
      empty: "請填寫內容",
      too_long: "內容最多2000字",
      bad_email: "請確認電子郵件地址",
      invalid: "請確認填寫的內容",
      rate_limited: "短時間內傳送次數過多，請稍後再試",
      failed: "傳送失敗，請稍後再試",
    },
  },
} as const;

/** 약관 화면 문구 한 묶음의 모양 (글자 값이 아니라 "어떤 키가 있는지"만 봅니다) */
type LegalUiShape = { [K in keyof (typeof LEGAL_UI)["ja"]]: (typeof LEGAL_UI)["ja"][K] extends string ? string : { [P in keyof (typeof LEGAL_UI)["ja"][K]]: string } };
// 세 언어 모두 같은 키를 빠짐없이 갖췄는지 타입으로 검사합니다 (한 언어에만 키를 더하면 빨간 줄)
LEGAL_UI satisfies Record<Locale, LegalUiShape>;

export type LegalUi = LegalUiShape;

/** 언어에 맞는 약관·문의하기 화면 문구 */
export function legalUi(locale: Locale): LegalUi {
  return locale === "ja" ? JA_UI : LEGAL_UI[locale];
}
/** 일본어 문구에 줄바꿈 자리를 한 번만 넣어 둡니다 */
const JA_UI: LegalUi = withJaBreaks(LEGAL_UI.ja);

const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** 날짜 "2026-12-04" → 그 언어의 날짜 글자 (ja: 2026年12月4日 / ko: 2026년 12월 4일 / en: December 4, 2026) */
export function legalDate(date: string, locale: Locale): string {
  const [y, m, d] = date.split("-").map(Number);
  if (locale === "en") return `${EN_MONTHS[m - 1]} ${d}, ${y}`;
  if (isChinese(locale)) return `${y}年${m}月${d}日`;
  return locale === "ja" ? `${y}年${m}月${d}日` : `${y}년 ${m}월 ${d}일`;
}

/** 약관·문의하기 페이지의 브라우저 탭 제목. 예) "利用規約 | How's your Christmas" (?lang= 언어로) */
export function legalPageTitle(locale: Locale, kind: "terms" | "privacy" | "contact"): string {
  return `${LEGAL_UI[locale][kind]} | How's your Christmas`;
}
