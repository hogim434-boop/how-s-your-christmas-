// 개발용 확인 화면: 유료 편지지 전용 봉투 + 실링 왁스 시안 (12.11). 주소: /dev/envelope-seal
// 배포된 서비스(운영)에서는 닫혀 있습니다: 다른 개발용 화면과 같이 처음 화면으로 보냅니다.
//
// Next.js 16: searchParams(?뒤 값)는 Promise라서 await로 꺼냅니다.
// 이 프로젝트는 cacheComponents 모드라서, 요청마다 달라지는 값을 읽는 부분은 <Suspense>로 감쌉니다.

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { devToolsEnabled } from "@/lib/auth/next";
import { SealedEnvelopeDemo } from "./SealedEnvelopeDemo";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function PreviewContent({ searchParams }: { searchParams: SearchParams }) {
  await searchParams;
  if (!devToolsEnabled()) redirect("/");
  return <SealedEnvelopeDemo />;
}

export default function EnvelopeSealPreviewPage(props: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#1b2444]" />}>
      <PreviewContent searchParams={props.searchParams} />
    </Suspense>
  );
}
