"use client";

// 편지지 고르기 줄의 "큰 견본 카드" 한 장입니다. (12.9 유료 편지지 UI ①)
// 💡 실제 편지지(폭 340px)를 그대로 그린 뒤 작게 줄여(scale) 보여 줍니다 → 견본과 실제 편지지가 똑같이 생겼습니다
// 💡 견본 안의 움직임은 멈춰 둡니다(animation-play-state: paused). 20장이 한꺼번에 움직이면 휴대폰이 무거워지기 때문입니다
//    고른 편지지는 위의 큰 편지지에서 움직임이 그대로 보입니다
// 💡 inert: 견본 안의 버튼(누르면 종이 울리는 자리 등)이 눌리거나 화면 읽기 도구에 잡히지 않게 막습니다

import type { CSSProperties } from "react";
import type { PaperKey } from "@/lib/letters/papers";
import { PaperDecor } from "./PaperDecor";
import { PAPER_LOOK } from "./paperLook";

/** 원래 편지지 크기 (px). 유료 편지지 그림이 이 크기를 기준으로 그려져 있습니다 */
const FULL_W = 340;
const FULL_H = 436;
/** 견본 카드 크기 (px) */
export const THUMB_W = 44;
export const THUMB_H = 56;

/**
 * width: 카드 폭(px). 편지지 줄의 폭에 맞춰 바뀝니다 (12.10: 오른쪽 끝 카드가 반쯤 걸치도록). 높이는 같은 비율로 따라갑니다
 */
export function PaperThumb({ paper, silhouette = false, width = THUMB_W }: { paper: PaperKey; silhouette?: boolean; width?: number }) {
  const look = PAPER_LOOK[paper];
  const scale = width / FULL_W;
  const height = (width * THUMB_H) / THUMB_W;
  if (silhouette) {
    // 실루엣: 종이 색·무늬는 빼고, 장식 그림만 까맣게(brightness 0) 칠해 옅게 보여 줍니다 → 모양만 살짝 보입니다
    return (
      <span className="pointer-events-none relative block overflow-hidden bg-[#ece7de]" style={{ width, height }}>
        <span
          inert
          aria-hidden="true"
          className="absolute left-0 top-0 block origin-top-left overflow-hidden opacity-25 [&_*]:[animation-play-state:paused]!"
          style={{ width: FULL_W, height: FULL_H, transform: `scale(${scale})`, filter: "brightness(0)" }}
        >
          <PaperDecor paper={paper} />
        </span>
      </span>
    );
  }
  return (
    <span className="pointer-events-none relative block overflow-hidden" style={{ width, height }}>
      <span
        inert
        aria-hidden="true"
        className="absolute left-0 top-0 block origin-top-left overflow-hidden [&_*]:[animation-play-state:paused]!"
        style={{ ...look.background, width: FULL_W, height: FULL_H, transform: `scale(${scale})` } as CSSProperties}
      >
        <PaperDecor paper={paper} />
        {/* 글줄 몇 개: 편지지라는 느낌을 줍니다 */}
        <span
          className="absolute inset-x-8 bottom-10 block h-40"
          style={{ backgroundImage: `repeating-linear-gradient(transparent 0 31px, ${look.line} 31px 32px)` }}
        />
      </span>
    </span>
  );
}
