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

import { useEffect, useRef, useState } from "react";
import { useLogoGlow } from "./LogoGlow";

/** 영상 속 트리 꼭대기 큰 별이 뜨는 시각(초). 이 순간마다 화면 위 로고가 한 번 빛납니다 */
const STAR_AT = 8.8;

/** 화면을 "처음 만졌다"고 볼 동작들. 이 중 하나라도 일어나면 재생을 다시 시도합니다 */
const FIRST_TOUCH_EVENTS = [
  "touchstart",
  "pointerdown",
  "scroll",
  "keydown",
] as const;

export function LandingVideo() {
  const { bump } = useLogoGlow();
  const videoRef = useRef<HTMLVideoElement>(null);
  // 바로 전에 확인한 재생 시각. "별 시각을 막 지났는지" 알아보는 데 씁니다
  const lastTime = useRef(0);
  // 영상이 실제로 움직이기 시작했는지. 그 전까지는 영상을 투명하게 둡니다
  // (아이폰은 재생이 막히면 영상 위에 ▶ 버튼을 그리는데, CSS로는 숨겨지지 않는 경우가 있어서
  //  영상 자체를 안 보이게 하고 뒤에 깔아 둔 첫 장면 그림을 보여 줍니다)
  const [playing, setPlaying] = useState(false);

  // 💡 저절로 재생이 막혔을 때(아이폰 저전력 모드, 일부 앱 안 브라우저) 되살리기
  //    휴대폰은 "사용자가 화면을 만진 뒤"에는 재생을 허락해 줍니다.
  //    그래서 먼저 한 번 틀어 보고, 막히면 화면을 처음 만지는 순간 다시 틉니다.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // 화면 준비(React 연결)보다 영상이 먼저 재생을 시작했으면 onPlaying 신호를 놓쳤을 수 있어서 직접 확인합니다
    if (!video.paused && video.currentTime > 0) setPlaying(true);

    const stopWaiting = () =>
      FIRST_TOUCH_EVENTS.forEach((ev) =>
        window.removeEventListener(ev, retry, true),
      );
    // 재생에 성공했을 때만 기다리기를 멈춥니다(또 막히면 다음 터치에서 다시 시도)
    const retry = () => {
      video
        .play()
        .then(stopWaiting)
        .catch(() => {});
    };

    // play()는 성공/실패를 나중에 알려 주는 약속(Promise)을 돌려줍니다. 실패(막힘)면 터치를 기다립니다
    video.play().catch(() => {
      FIRST_TOUCH_EVENTS.forEach((ev) =>
        window.addEventListener(ev, retry, { capture: true, passive: true }),
      );
    });

    // 화면을 떠날 때 기다리던 것을 정리합니다
    return stopWaiting;
  }, []);

  return (
    // 바탕에 첫 장면 그림을 깔아 둡니다. 영상이 재생되기 전(또는 막혔을 때)에는 이 그림이 보입니다
    <div
      className="h-full w-full bg-cover bg-center"
      style={{ backgroundImage: "url(/landing/village.jpg)" }}
    >
      <video
        ref={videoRef}
        // - muted + playsInline: 휴대폰(특히 아이폰·앱 안 브라우저)에서 소리 없이 저절로 재생되기 위한 조건입니다
        // - poster: 영상을 받는 동안 먼저 보이는 첫 장면 그림
        // - object-cover: 화면 비율이 달라도 빈틈 없이 꽉 채웁니다(넘치는 부분은 잘림)
        // - aria-hidden: 꾸밈용 영상이라 화면 읽기 도구가 읽지 않게 합니다
        // - landing-video: 막혔을 때 뜨는 아이폰 기본 ▶ 버튼을 숨기는 표시(app/globals.css)
        // - playing 전에는 opacity-0(투명): 막혔을 때 ▶ 버튼까지 함께 안 보이게 합니다
        className={`landing-video h-full w-full object-cover transition-opacity duration-300 ${playing ? "opacity-100" : "opacity-0"}`}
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
        // 영상이 실제로 움직이기 시작한 순간 불립니다 → 영상을 보이게 합니다
        onPlaying={() => setPlaying(true)}
      />
    </div>
  );
}
