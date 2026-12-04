// 스토리 편지 링크의 입구입니다. 주소: /to/편지코드 (안 B, 12.3)
//  - 인스타 스토리에 올린 링크를 누른 "마을 밖 사람"이 로그인 없이 이름만 적고 그 주민에게 편지를 씁니다
//  - 눌러도 마을 주민이 되지 않습니다 (초대 링크 /invite 와 완전히 따로)
//  - 받는 사람이 없거나 마을을 떠났으면 "사용할 수 없는 링크", 12.25 이후에는 "마감" 안내
// 💡 인스타 앱 안의 브라우저에서 빨리 뜨도록 3D(three.js)를 전혀 쓰지 않는 가벼운 2D 화면입니다.
//
// Next.js 16: params·searchParams는 Promise라서 await로 꺼내고, cacheComponents 모드라 그 부분을 <Suspense>로 감쌉니다.

import { Suspense } from "react";
import type { Metadata } from "next";
import { GuestLetterForm, GuestNotice } from "@/components/guest/GuestLetterForm";
import { LocaleProvider } from "@/components/LocaleProvider";
import { guestShareMetadata, localeFromQuery } from "@/i18n/shareMetadata";
import { findStoryTarget } from "@/lib/guest/target";
import { VILLAGE_COLORS } from "@/lib/village/theme";

async function GuestContent({ params, searchParams }: PageProps<"/to/[code]">) {
  const code = (await params).code;
  const query = await searchParams;
  const target = await findStoryTarget(code);

  return (
    // 언어: 링크 끝 ?lang= (올린 사람의 마을 언어)가 최우선. 없을 때만 저장된 언어 → 휴대폰 언어 → 일본어 (12.4 사용자 결정)
    <LocaleProvider linkLocale={localeFromQuery(query.lang)} linkFirst>
      {!target ? (
        <GuestNotice kind="invalid" />
      ) : target.closed ? (
        <GuestNotice kind="closed" />
      ) : (
        <GuestLetterForm code={code} recipientName={target.recipientName} level={target.level} />
      )}
    </LocaleProvider>
  );
}

/** 링크 미리보기: "○○님에게 편지를 써 주세요" (?lang= 언어로) */
export async function generateMetadata({ params, searchParams }: PageProps<"/to/[code]">): Promise<Metadata> {
  const [{ code }, query] = await Promise.all([params, searchParams]);
  const target = await findStoryTarget(code).catch(() => null);
  return guestShareMetadata(localeFromQuery(query.lang) ?? undefined, target?.recipientName ?? null);
}

export default function GuestLetterPage(props: PageProps<"/to/[code]">) {
  return (
    <main className="flex min-h-dvh w-full items-center justify-center p-5" style={{ backgroundColor: VILLAGE_COLORS.sky }}>
      <Suspense fallback={null}>
        <GuestContent {...props} />
      </Suspense>
    </main>
  );
}
