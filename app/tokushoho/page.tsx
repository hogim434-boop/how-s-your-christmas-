// 특정상거래법 표기 페이지. 주소: /tokushoho  (?lang=ko 처럼 언어를 붙일 수 있음) (12.9)
// 💡 로그인하지 않아도 열립니다 (proxy.ts가 막는 주소가 아님). Stripe 가입 화면에 이 주소를 적습니다.
//
// Next.js 16: searchParams는 Promise라서 await로 꺼내고, cacheComponents 모드라 그 부분만 <Suspense>로 감쌉니다.

import { Suspense } from "react";
import type { Metadata } from "next";
import { LocaleProvider } from "@/components/LocaleProvider";
import { TokushohoPage } from "@/components/legal/TokushohoPage";
import { DEFAULT_LOCALE } from "@/i18n/messages";
import { localeFromQuery } from "@/i18n/shareMetadata";

const TITLES = { ja: "特定商取引法に基づく表記", ko: "특정상거래법에 따른 표기", en: "Legal Notice", zh: "法律声明", "zh-TW": "法律聲明" } as const;

export async function generateMetadata({ searchParams }: PageProps<"/tokushoho">): Promise<Metadata> {
  const locale = localeFromQuery((await searchParams).lang) ?? DEFAULT_LOCALE;
  return { title: `${TITLES[locale]} | How's your Christmas` };
}

async function Content({ searchParams }: PageProps<"/tokushoho">) {
  const query = await searchParams;
  return (
    <LocaleProvider linkLocale={localeFromQuery(query.lang)}>
      <TokushohoPage />
    </LocaleProvider>
  );
}

export default function Page(props: PageProps<"/tokushoho">) {
  return (
    <Suspense
      fallback={
        <LocaleProvider>
          <TokushohoPage />
        </LocaleProvider>
      }
    >
      <Content {...props} />
    </Suspense>
  );
}
