// 개발용 시안 화면: 주민이 직접 다는 장식 7종의 1~4단계 모습을 한 장에 보여 줍니다. 주소: /dev/ornament-stages
// 배포된 서비스(운영)에서는 닫혀 있습니다: /dev/ornaments 와 같은 방식으로 처음 화면으로 보냅니다.
//
// 이 프로젝트는 cacheComponents 모드라서, 요청마다 달라지는 값(개발 도구 켜짐 여부)을 읽는 부분은 <Suspense>로 감쌉니다.

import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import OrnamentStagesLoader from "@/components/village/OrnamentStagesLoader";
import { devToolsEnabled } from "@/lib/auth/next";

async function StagesContent() {
  await connection();
  if (!devToolsEnabled()) redirect("/");
  return <OrnamentStagesLoader />;
}

export default function OrnamentStagesPage() {
  return (
    <Suspense fallback={<div className="h-dvh w-full bg-[#143524]" />}>
      <StagesContent />
    </Suspense>
  );
}
