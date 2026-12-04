// 개인정보처리방침 페이지. 주소: /privacy  (?lang=ko 처럼 언어를 붙일 수 있음) (12.4)
// 💡 로그인하지 않아도 열립니다 (proxy.ts가 막는 주소가 아님). 로그인 업체 설정에 이 주소를 등록할 수 있습니다.
//
// Next.js 16: searchParams(주소의 ? 뒤 값)는 Promise라서 await로 꺼냅니다.
// 이 프로젝트는 cacheComponents 모드라서, 그 값을 읽는 부분만 <Suspense>로 감쌉니다.
// 값을 읽는 동안에는 기본 언어(또는 이 브라우저에 저장된 언어)로 같은 화면이 먼저 보입니다.

import { Suspense } from "react";
import type { Metadata } from "next";
import { LocaleProvider } from "@/components/LocaleProvider";
import { LegalDocPage } from "@/components/legal/LegalPage";
import { legalPageTitle } from "@/i18n/legal";
import { DEFAULT_LOCALE } from "@/i18n/messages";
import { localeFromQuery } from "@/i18n/shareMetadata";

export async function generateMetadata({ searchParams }: PageProps<"/privacy">): Promise<Metadata> {
  return { title: legalPageTitle(localeFromQuery((await searchParams).lang) ?? DEFAULT_LOCALE, "privacy") };
}

async function Content({ searchParams }: PageProps<"/privacy">) {
  const query = await searchParams;
  return (
    <LocaleProvider linkLocale={localeFromQuery(query.lang)}>
      <LegalDocPage kind="privacy" />
    </LocaleProvider>
  );
}

export default function PrivacyPage(props: PageProps<"/privacy">) {
  return (
    <Suspense
      fallback={
        <LocaleProvider>
          <LegalDocPage kind="privacy" />
        </LocaleProvider>
      }
    >
      <Content {...props} />
    </Suspense>
  );
}
