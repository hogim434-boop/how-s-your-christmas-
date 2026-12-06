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
import { GuestShootDirector } from "@/components/guest/GuestShootDirector";
import { LocaleProvider } from "@/components/LocaleProvider";
import { guestShareMetadata, localeFromQuery } from "@/i18n/shareMetadata";
import { findStoryTarget } from "@/lib/guest/target";
import { clampGuestLevel } from "@/lib/guest/levels";
import { DEMO_VILLAGE_ID, devToolsEnabled } from "@/lib/auth/next";
import { VILLAGE_COLORS } from "@/lib/village/theme";

/** 주소 값 하나를 글자로 (여러 개면 첫 번째) */
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function GuestContent({ params, searchParams }: PageProps<"/to/[code]">) {
  const code = (await params).code;
  const query = await searchParams;

  // 개발용 연습 페이지 /to/demo (개발 도구가 켜진 서버에서만). 데이터베이스를 읽거나 쓰지 않고, 보내기도 가짜로 끝납니다.
  // 홍보 영상 촬영(?shoot=G1)과 화면 확인용. 예: /to/demo?lang=ko&name=지은&lv=2&after=3
  //  - name: 받는 사람 이름 / lv: 지금 집 단계 / after: 보낸 뒤 집 단계 (없으면 lv 그대로)
  if (code === DEMO_VILLAGE_ID && devToolsEnabled()) {
    const level = clampGuestLevel(Number(one(query.lv) ?? 2));
    const after = clampGuestLevel(Number(one(query.after) ?? level));
    const shoot = one(query.shoot);
    return (
      <LocaleProvider linkLocale={localeFromQuery(query.lang)} linkFirst>
        {/* 촬영 감독은 폼 바깥에 둡니다 (폼은 단계마다 다른 화면을 그려서, 안에 두면 단계가 바뀔 때 감독이 처음부터 다시 시작됨) */}
        {shoot && <GuestShootDirector clipId={shoot} />}
        <GuestLetterForm code={code} recipientName={one(query.name) || "지은"} level={level} demo={{ after }} />
      </LocaleProvider>
    );
  }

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
