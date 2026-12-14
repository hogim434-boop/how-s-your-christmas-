"use client";

// 특정상거래법 표기 페이지 화면입니다. 주소: /tokushoho (12.9)
// 💡 특정상거래법(特定商取引法)이란? 일본에서 인터넷으로 물건·디지털 상품을 팔 때
//    "누가 팔고, 얼마고, 어떻게 내고, 환불은 어떻게 되는지"를 한 페이지에 적어 두라는 법입니다.
//    Stripe(결제 회사)에 가입할 때도 이 페이지 주소를 요구합니다.
// 💡 이용약관·개인정보처리방침과 같은 "흰 바탕·기본 글꼴" 문서 모양이고, 내용은 "항목 | 내용" 표입니다.
// ⚠️ 법률 자문을 받은 글이 아닙니다. 판매 항목(상품·결제 수단)이 바뀌면 이 표도 함께 고칩니다.

import Link from "next/link";
import type { Locale } from "@/i18n/messages";
import { useLegalLocale } from "@/components/legal/LegalPage";
import { docLocale, legalDate, type DocLocale } from "@/i18n/legal";
import { CONTACT_PATH, OPERATOR, POLICY_UPDATED, PRIVACY_PATH, SELLER, TERMS_PATH } from "@/lib/legal";

/** 약관 화면과 같은 휴대폰 기본 글꼴 */
const DOC_FONT =
  '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Apple SD Gothic Neo", "Noto Sans JP", "Noto Sans KR", "Malgun Gothic", "Yu Gothic", sans-serif';

/** 약관 화면과 같은 색 */
const DOC = { text: "#1f2330", body: "#474c5c", muted: "#8a8f9e", line: "#e9ebf0", box: "#f6f7f9" } as const;

type Row = { label: string; value: string };
type Text = { title: string; note: string; updated: string; back: string; terms: string; privacy: string; contact: string; rows: Row[] };

/** 언어별 표 내용 (법이 일본 법이라 일본어가 기준이고, 한국어·영어는 같은 내용을 옮긴 것입니다) */
function tokushohoText(locale: DocLocale): Text {
  const name = SELLER.name[locale];
  const email = OPERATOR.email;
  if (locale === "ko") {
    return {
      title: "특정상거래법에 따른 표기",
      note: "일본 「특정상거래법」에 따라 판매자 정보를 아래와 같이 알려 드립니다.",
      updated: "마지막 수정일: {date}",
      back: "‹ 돌아가기",
      terms: "이용약관",
      privacy: "개인정보처리방침",
      contact: "문의하기",
      rows: [
        { label: "판매자", value: name },
        { label: "운영 책임자", value: name },
        { label: "주소", value: "요청하시면 지체 없이 알려 드립니다." },
        { label: "전화번호", value: "요청하시면 지체 없이 알려 드립니다. 문의는 메일 또는 문의하기 페이지로 부탁드립니다." },
        { label: "메일 주소", value: email },
        { label: "판매 가격", value: "각 상품의 구매 화면에 표시합니다 (세금 포함)." },
        { label: "상품 가격 외에 드는 비용", value: "없습니다. 인터넷 접속·통신 요금은 이용자 부담입니다." },
        { label: "결제 방법", value: "신용카드, Apple Pay, Google Pay, PayPay, 카카오페이, 네이버페이 등 (구매 화면에 이용할 수 있는 방법이 표시됩니다)" },
        { label: "결제 시기", value: "구매 절차를 마친 때에 결제됩니다." },
        { label: "상품을 받는 시기", value: "결제가 끝나면 바로 이용할 수 있습니다." },
        {
          label: "반품·취소",
          value:
            "디지털 상품의 특성상 구매 후 반품·취소는 받지 않습니다. 다만 상품에 문제가 있어 이용할 수 없을 때, 또는 미성년자가 보호자 동의 없이 구매했을 때는 문의하기 페이지로 연락해 주세요. 확인한 뒤 환불 등으로 대응합니다.",
        },
        { label: "이용 환경", value: "최신 버전의 Safari·Chrome 등 인터넷 브라우저 (iPhone·Android·PC)" },
      ],
    };
  }
  if (locale === "en") {
    return {
      title: "Legal Notice (Specified Commercial Transactions Act)",
      note: "Seller information disclosed under Japan's Act on Specified Commercial Transactions.",
      updated: "Last updated: {date}",
      back: "‹ Back",
      terms: "Terms of Service",
      privacy: "Privacy Policy",
      contact: "Contact",
      rows: [
        { label: "Seller", value: name },
        { label: "Person in charge", value: name },
        { label: "Address", value: "We will disclose it without delay upon request." },
        { label: "Phone number", value: "We will disclose it without delay upon request. Please contact us by email or through the Contact page." },
        { label: "Email", value: email },
        { label: "Price", value: "Shown on each item's purchase screen (tax included)." },
        { label: "Additional fees", value: "None. Internet connection and data charges are paid by the customer." },
        { label: "Payment methods", value: "Credit cards, Apple Pay, Google Pay, PayPay, Kakao Pay, Naver Pay, etc. (available methods are shown on the purchase screen)" },
        { label: "Payment timing", value: "Charged when the purchase is completed." },
        { label: "Delivery", value: "Available immediately after payment is completed." },
        {
          label: "Returns and cancellations",
          value:
            "Due to the nature of digital items, we do not accept returns or cancellations after purchase. However, if an item cannot be used because of a defect, or if a minor purchased without a guardian's consent, please contact us through the Contact page and we will respond with a refund or other remedy after confirming.",
        },
        { label: "System requirements", value: "The latest version of a web browser such as Safari or Chrome (iPhone, Android, PC)" },
      ],
    };
  }
  return {
    title: "特定商取引法に基づく表記",
    note: "「特定商取引に関する法律」に基づき、販売事業者の情報を次のとおり表示します。",
    updated: "最終更新日：{date}",
    back: "‹ 戻る",
    terms: "利用規約",
    privacy: "プライバシーポリシー",
    contact: "お問い合わせ",
    rows: [
      { label: "販売事業者", value: name },
      { label: "運営責任者", value: name },
      { label: "所在地", value: "請求があった場合、遅滞なく開示いたします。" },
      { label: "電話番号", value: "請求があった場合、遅滞なく開示いたします。お問い合わせはメールまたはお問い合わせページからお願いします。" },
      { label: "メールアドレス", value: email },
      { label: "販売価格", value: "各商品の購入画面に表示します（税込）。" },
      { label: "商品代金以外の必要料金", value: "ありません。インターネット接続料金・通信料金はお客様のご負担となります。" },
      { label: "お支払い方法", value: "クレジットカード、Apple Pay、Google Pay、PayPay、カカオペイ、ネイバーペイなど（利用できる方法は購入画面に表示されます）" },
      { label: "お支払い時期", value: "購入手続きの完了時に決済されます。" },
      { label: "商品の引渡時期", value: "決済完了後、すぐにご利用いただけます。" },
      {
        label: "返品・キャンセル",
        value:
          "デジタル商品の性質上、購入後の返品・キャンセルはお受けしておりません。ただし、商品の不具合によりご利用いただけない場合、または未成年の方が保護者の同意なく購入された場合は、お問い合わせページからご連絡ください。確認のうえ、返金などで対応いたします。",
      },
      { label: "動作環境", value: "最新版のSafari・Chromeなどのブラウザ（iPhone・Android・PC）" },
    ],
  };
}

export function TokushohoPage() {
  const locale = useLegalLocale();
  // 중국어 화면은 영어판 표를 보여 줍니다 (법률 문서는 영어판, 12.14 사용자 결정)
  const t = tokushohoText(docLocale(locale));
  return (
    <div className="min-h-dvh w-full bg-white" style={{ color: DOC.text, fontFamily: DOC_FONT }}>
      <main className="mx-auto w-full max-w-2xl px-5 pb-16 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <Link href="/" className="inline-flex min-h-11 items-center text-[14px]" style={{ color: DOC.muted }}>
          {t.back}
        </Link>
        <h1 className="mt-2 text-[22px] font-bold leading-snug tracking-tight">{t.title}</h1>
        <p className="mt-1.5 text-[13px]" style={{ color: DOC.muted }}>
          {t.updated.replace("{date}", legalDate(POLICY_UPDATED, docLocale(locale)))}
        </p>
        <p className="mt-6 text-[14.5px] leading-[1.8]" style={{ color: DOC.body }}>
          {t.note}
        </p>
        {/* 항목 | 내용 표. 휴대폰에서는 항목이 위, 내용이 아래로 쌓입니다 */}
        <dl className="mt-6 overflow-hidden rounded-xl" style={{ border: `1px solid ${DOC.line}` }}>
          {t.rows.map((row, i) => (
            <div key={row.label} className="flex flex-col sm:flex-row" style={{ borderTop: i === 0 ? "none" : `1px solid ${DOC.line}` }}>
              <dt className="shrink-0 px-4 py-3 text-[13.5px] font-semibold sm:w-48" style={{ backgroundColor: DOC.box }}>
                {row.label}
              </dt>
              <dd className="break-words px-4 py-3 text-[14px] leading-[1.75]" style={{ color: DOC.body }}>
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
        <nav className="mt-12 flex flex-wrap justify-center gap-x-1 text-[13px]" style={{ color: DOC.muted }}>
          <Link href={TERMS_PATH} className="flex min-h-11 items-center px-3 underline underline-offset-2">
            {t.terms}
          </Link>
          <Link href={PRIVACY_PATH} className="flex min-h-11 items-center px-3 underline underline-offset-2">
            {t.privacy}
          </Link>
          <Link href={CONTACT_PATH} className="flex min-h-11 items-center px-3 underline underline-offset-2">
            {t.contact}
          </Link>
        </nav>
      </main>
    </div>
  );
}
