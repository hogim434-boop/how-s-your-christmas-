"use client";

// 첫 화면(로그인 화면)의 배경 영상입니다. (12.6: 3D 장면 → 마을 영상으로 교체)
//
// 💡 왜 영상인가요?
//    광고로 처음 온 사람에게 "친구와 마을을 만들고, 편지를 보내면 트리가 완성된다"는 흐름을 몇 초 안에 보여 주려고요.
//    예전 3D 배경(components/three/TitleScene.tsx)은 조용한 우체통 장면이라 무엇을 하는 서비스인지 알기 어려웠습니다.
//    영상은 3D 프로그램을 내려받아 휴대폰이 직접 그릴 필요가 없어서, 앱 안 브라우저에서도 첫 화면이 빨리 뜹니다.
//
// 영상 = 학생회 스토리 트레일러의 문구 없는 판(school-story_15s_60fps)에서 끝 로고 직전(0~11.9초).
// 영상 안에 글자가 없어서 모든 언어 화면에서 같은 영상을 씁니다.

import { useRef } from "react";
import { useLogoGlow } from "./LogoGlow";

/** 영상 속 트리 꼭대기 큰 별이 뜨는 시각(초). 이 순간마다 화면 위 로고가 한 번 빛납니다 */
const STAR_AT = 8.8;

export function LandingVideo() {
  const { bump } = useLogoGlow();
  // 바로 전에 확인한 재생 시각. "별 시각을 막 지났는지" 알아보는 데 씁니다
  const lastTime = useRef(0);

  return (
    <video
      // - muted + playsInline: 휴대폰(특히 아이폰·앱 안 브라우저)에서 소리 없이 저절로 재생되기 위한 조건입니다
      // - poster: 영상을 받는 동안 먼저 보이는 첫 장면 그림
      // - object-cover: 화면 비율이 달라도 빈틈 없이 꽉 채웁니다(넘치는 부분은 잘림)
      // - aria-hidden: 꾸밈용 영상이라 화면 읽기 도구가 읽지 않게 합니다
      className="h-full w-full object-cover"
      src="/landing/village.mp4"
      poster="/landing/village.jpg"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
      // 재생 시각이 바뀔 때마다(1초에 4번쯤) 불립니다. 직전엔 별 시각 전이었고 지금은 지났으면 → 로고 빛내기
      // (반복 재생으로 0초로 돌아가면 lastTime이 다시 작아져서, 다음 바퀴에도 또 빛납니다)
      onTimeUpdate={(e) => {
        const now = e.currentTarget.currentTime;
        if (lastTime.current < STAR_AT && now >= STAR_AT) bump();
        lastTime.current = now;
      }}
    />
  );
}
