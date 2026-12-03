"use client";

// 퍼즐 그림 장면(/dev/puzzle)을 "브라우저에서만" 불러오는 연결 파일입니다. (OrnamentPreviewLoader와 같은 방식)
// 3D는 서버에서 그릴 수 없어서 ssr: false를 쓰는데, 이 옵션은 "use client" 파일에서만 가능합니다.

import dynamic from "next/dynamic";
import type { PuzzleCamera, PuzzleTree } from "./PuzzleScene";

const PuzzleScene = dynamic(() => import("./PuzzleScene"), {
  ssr: false,
  loading: () => <div className="h-dvh w-full bg-[#1c2550]" />,
});

export default function PuzzleLoader({ cam, grid, tree }: { cam: PuzzleCamera; grid: boolean; tree?: PuzzleTree }) {
  return <PuzzleScene cam={cam} grid={grid} tree={tree} />;
}
