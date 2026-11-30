"use client";

// 오너먼트 단계 시안 화면(/dev/ornament-stages)의 3D 부분을 "브라우저에서만" 불러오는 연결 파일입니다. (OrnamentPreviewLoader와 같은 방식)

import dynamic from "next/dynamic";

const OrnamentStagesPreview = dynamic(() => import("./OrnamentStagesPreview"), {
  ssr: false,
  loading: () => <div className="h-dvh w-full bg-[#143524]" />,
});

export default function OrnamentStagesLoader() {
  return <OrnamentStagesPreview />;
}
