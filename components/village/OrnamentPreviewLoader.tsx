"use client";

// 오너먼트 확인 화면(/dev/ornaments)의 3D 부분을 "브라우저에서만" 불러오는 연결 파일입니다. (VillageLoader와 같은 방식)
// 3D는 서버에서 그릴 수 없어서 ssr: false를 쓰는데, 이 옵션은 "use client" 파일에서만 가능합니다.

import dynamic from "next/dynamic";

const OrnamentPreview = dynamic(() => import("./OrnamentPreview"), {
  ssr: false,
  loading: () => <div className="h-dvh w-full bg-[#eaf3fc]" />,
});

export default function OrnamentPreviewLoader({ night, rotation }: { night: boolean; rotation: number }) {
  return <OrnamentPreview night={night} rotation={rotation} />;
}
