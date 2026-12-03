// 개발용: 인스타그램 퍼즐 피드(9조각) 큰 그림을 찍는 화면입니다. 주소: /dev/puzzle
//  - ?grid=1                 : 자르는 선(1/3, 2/3) 겹쳐 보기
//  - ?cam=x,y,z&look=x,y,z&fov=n : 카메라 자리 바꿔 보기 (구도 맞추기용)
//  - ?tree=classic           : 장식 없는 짙은 초록 트리 + 금빛 전구 + 작은 금별 (기본은 실루엣 트리)
// 촬영은 scripts/puzzle/shoot.cjs 가 이 화면을 3240×4320으로 찍어 9조각으로 자릅니다.
// 배포된 서비스(운영)에서는 닫혀 있습니다: /dev/ornaments 와 같은 방식으로 처음 화면으로 보냅니다.
//
// Next.js 16: searchParams(?뒤 값)는 Promise라서 await로 꺼냅니다.
// 이 프로젝트는 cacheComponents 모드라서, 이런 "요청마다 달라지는 값"을 읽는 부분은 <Suspense>로 감싸야 합니다.

import { Suspense } from "react";
import { redirect } from "next/navigation";
import PuzzleLoader from "@/components/village/puzzle/PuzzleLoader";
import { devToolsEnabled } from "@/lib/auth/next";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** "1,2,3" → [1, 2, 3]. 형식이 틀리면 기본값 */
function vec(value: string | undefined, fallback: [number, number, number]): [number, number, number] {
  const n = (value ?? "").split(",").map(Number);
  return n.length === 3 && n.every(Number.isFinite) ? (n as [number, number, number]) : fallback;
}

/** 기본 구도 (9칸 배치에 맞춘 값) */
const DEFAULT_CAM = { position: [0, 20, 48] as [number, number, number], look: [0, 8, 0] as [number, number, number], fov: 32 };

async function PuzzleContent({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  if (!devToolsEnabled()) redirect("/");
  const fov = Number(first(query.fov));
  const cam = {
    position: vec(first(query.cam), DEFAULT_CAM.position),
    look: vec(first(query.look), DEFAULT_CAM.look),
    fov: Number.isFinite(fov) && fov > 0 ? fov : DEFAULT_CAM.fov,
  };
  return <PuzzleLoader cam={cam} grid={first(query.grid) === "1"} tree={first(query.tree) === "classic" ? "classic" : "silhouette"} />;
}

export default function PuzzlePage(props: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className="h-dvh w-full bg-[#1c2550]" />}>
      <PuzzleContent searchParams={props.searchParams} />
    </Suspense>
  );
}
