// 개발용 연습 화면: 마을 만들기 화면(/villages/new)과 똑같이 생겼지만 로그인도, 데이터베이스도 쓰지 않습니다. 주소: /dev/create-demo
//  - 홍보 영상 촬영(?shoot=K1, 사용법 영상 1편)과 화면 확인용. 예: /dev/create-demo?lang=ja&shoot=K1
//  - 카드를 눌러도 마을이 생기지 않고 「만드는 중」 모습만 보입니다 (CreateVillageForm의 demo)
// 배포된 서비스(운영)에서는 닫혀 있습니다: 다른 개발용 화면과 같은 방식으로 처음 화면으로 보냅니다.
//
// Next.js 16: searchParams(?뒤 값)는 Promise라서 await로 꺼내고, cacheComponents 모드라 그 부분을 <Suspense>로 감쌉니다.

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { GuestShootDirector } from "@/components/guest/GuestShootDirector";
import { LocaleProvider } from "@/components/LocaleProvider";
import { CreateVillageForm } from "@/components/villages/CreateVillageForm";
import { localeFromQuery } from "@/i18n/shareMetadata";
import { devToolsEnabled } from "@/lib/auth/next";
import { UI_COLORS } from "@/lib/village/theme";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

/** 주소 값 하나를 글자로 (여러 개면 첫 번째) */
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function DemoContent({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  if (!devToolsEnabled()) redirect("/");
  const shoot = one(query.shoot);
  return (
    <LocaleProvider linkLocale={localeFromQuery(query.lang)} linkFirst>
      {shoot && <GuestShootDirector clipId={shoot} set="create" />}
      <CreateVillageForm demo />
    </LocaleProvider>
  );
}

export default function CreateDemoPage(props: { searchParams: SearchParams }) {
  return (
    // 진짜 마을 만들기 화면(app/villages/new/page.tsx)과 같은 배경·배치
    <main
      className="flex min-h-dvh w-full flex-col items-center justify-center gap-3 p-3"
      style={{ backgroundColor: UI_COLORS.nightSky }}
    >
      <Suspense fallback={null}>
        <DemoContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
