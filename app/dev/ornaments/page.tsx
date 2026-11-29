// 개발용 확인 화면: 업그레이드 볼 오너먼트 6종을 크게 보여 줍니다. 주소: /dev/ornaments
//  - ?night=1 : 밤 조명과 밤의 자기 빛(emissive), 빛 번짐(Bloom)까지 켠 모습
//  - ?rot=0.6 : 볼을 옆으로 돌려 본 각도(라디안). 옆·뒤의 무늬를 볼 때 씁니다
//
// 마을 화면에서는 볼이 지름 30픽셀쯤으로 작아서 참고 그림과 비교하기 어렵습니다. 그래서 같은 모양·같은 재질·같은 조명 값으로 크게 그립니다.
// 배포된 서비스(운영)에서는 닫혀 있습니다: 연습용 마을(/village/demo)과 같은 방식으로 처음 화면으로 보냅니다.
//
// Next.js 16: searchParams(?뒤 값)는 Promise라서 await로 꺼냅니다.
// 이 프로젝트는 cacheComponents 모드라서, 이런 "요청마다 달라지는 값"을 읽는 부분은 <Suspense>로 감싸야 합니다.

import { Suspense } from "react";
import { redirect } from "next/navigation";
import OrnamentPreviewLoader from "@/components/village/OrnamentPreviewLoader";
import { devToolsEnabled } from "@/lib/auth/next";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function PreviewContent({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  if (!devToolsEnabled()) redirect("/");
  const rotation = Number(first(query.rot));
  return (
    <OrnamentPreviewLoader night={first(query.night) === "1"} rotation={Number.isFinite(rotation) ? rotation : 0} />
  );
}

export default function OrnamentPreviewPage(props: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className="h-dvh w-full bg-[#eaf3fc]" />}>
      <PreviewContent searchParams={props.searchParams} />
    </Suspense>
  );
}
