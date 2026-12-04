// 문의하기 페이지. 주소: /contact  (?lang=ko 처럼 언어를 붙일 수 있음) (12.4)
// 💡 로그인하지 않아도 열리고 보낼 수 있습니다. 보낸 내용은 Supabase의 contact_messages 표에 저장됩니다 (마이그레이션 25).
//
// Next.js 16: searchParams는 Promise라서 await로 꺼내고, cacheComponents 모드라 그 부분만 <Suspense>로 감쌉니다.

import { Suspense } from "react";
import type { Metadata } from "next";
import { LocaleProvider } from "@/components/LocaleProvider";
import { ContactForm } from "@/components/contact/ContactForm";
import { legalPageTitle } from "@/i18n/legal";
import { DEFAULT_LOCALE } from "@/i18n/messages";
import { localeFromQuery } from "@/i18n/shareMetadata";

export async function generateMetadata({ searchParams }: PageProps<"/contact">): Promise<Metadata> {
  return { title: legalPageTitle(localeFromQuery((await searchParams).lang) ?? DEFAULT_LOCALE, "contact") };
}

async function Content({ searchParams }: PageProps<"/contact">) {
  const query = await searchParams;
  return (
    <LocaleProvider linkLocale={localeFromQuery(query.lang)}>
      <ContactForm />
    </LocaleProvider>
  );
}

export default function ContactPage(props: PageProps<"/contact">) {
  return (
    <Suspense
      fallback={
        <LocaleProvider>
          <ContactForm />
        </LocaleProvider>
      }
    >
      <Content {...props} />
    </Suspense>
  );
}
