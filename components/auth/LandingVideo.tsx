"use client";

// 첫 화면(로그인 화면)의 배경 영상입니다. (12.6: 3D 장면 → 마을 영상으로 교체)
//
// 💡 왜 영상인가요?
//    광고로 처음 온 사람에게 "친구와 마을을 만들고, 편지를 보내면 트리가 완성된다"는 흐름을 몇 초 안에 보여 주려고요.
//    예전 3D 배경(components/three/TitleScene.tsx)은 조용한 우체통 장면이라 무엇을 하는 서비스인지 알기 어려웠습니다.
//    영상은 3D 프로그램을 내려받아 휴대폰이 직접 그릴 필요가 없어서, 앱 안 브라우저에서도 첫 화면이 빨리 뜹니다.
//
// 영상 = 학생회 스토리 트레일러의 문구 없는 판(school-story_15s_60fps)에서 끝 로고 직전까지.
//        12.8: 편지 장면이 먼저 나오도록 시작점을 옮겼습니다 (장면 시간표: lib/landing/scenes.ts)
// 영상 안에 글자가 없어서 모든 언어 화면에서 같은 영상을 씁니다.
//
// 12.8 빨리 뜨게 하기 (화질은 그대로):
//  - 영상(5MB)은 화면 준비(React 연결)가 끝난 뒤에 받기 시작합니다. 전에는 처음부터 함께 받아서
//    버튼·글자에 필요한 파일과 인터넷 길을 나눠 쓰느라 버튼이 늦게 떴습니다.
//  - 그동안은 영상 첫 장면 사진을 가장 먼저 받아 보여 줍니다(fetchPriority="high").

import { useEffect, useRef, useState } from "react";
import { useLogoGlow } from "./LogoGlow";
import { FIRST_LINE, IDLE_AFTER_MS, IDLE_LINE, STAR_AT, lineAt } from "@/lib/landing/scenes";

/** 영상 파일과 첫 장면 사진 */
const VIDEO_SRC = "/landing/village.mp4";
const POSTER_SRC = "/landing/village.jpg";

/** 화면을 "처음 만졌다"고 볼 동작들. 이 중 하나라도 일어나면 재생을 다시 시도합니다 */
const FIRST_TOUCH_EVENTS = [
  "touchstart",
  "pointerdown",
  "scroll",
  "keydown",
] as const;

export function LandingVideo() {
  const { bump, setScene } = useLogoGlow();
  const videoRef = useRef<HTMLVideoElement>(null);
  // 바로 전에 확인한 재생 시각. "별 시각을 막 지났는지" 알아보는 데 씁니다
  const lastTime = useRef(0);
  // 지금 화면에 보이는 한 줄 번호. 처음엔 첫째 줄이 보이고 있습니다.
  // 💡 줄이 "실제로 바뀔 때만" 알립니다. 처음 재생을 시작할 때 같은 첫째 줄을 또 알리면,
  //    화면이 바뀐 것으로 보고 떠오르는 효과가 한 번 더 나와 깜빡여 보이기 때문입니다 (12.8)
  const shownLine = useRef<number>(FIRST_LINE);
  // 영상이 실제로 움직이기 시작했는지. 그 전까지는 영상을 투명하게 둡니다
  // (아이폰은 재생이 막히면 영상 위에 ▶ 버튼을 그리는데, CSS로는 숨겨지지 않는 경우가 있어서
  //  영상 자체를 안 보이게 하고 뒤에 깔아 둔 첫 장면 그림을 보여 줍니다)
  const [playing, setPlaying] = useState(false);
  // 영상 주소. 처음(서버가 그린 화면)에는 비워 두어 영상을 받지 않고, 화면 준비가 끝나면 채웁니다
  const [src, setSrc] = useState<string | undefined>(undefined);

  // 💡 저절로 재생이 막혔을 때(아이폰 저전력 모드, 일부 앱 안 브라우저) 되살리기
  //    휴대폰은 "사용자가 화면을 만진 뒤"에는 재생을 허락해 줍니다.
  //    그래서 먼저 한 번 틀어 보고, 막히면 화면을 처음 만지는 순간 다시 틉니다.
  /** 보여 줄 줄이 지금과 다를 때만 알립니다 */
  const showLine = (line: number) => {
    if (line === shownLine.current) return;
    shownLine.current = line;
    setScene(line);
  };

  // 영상이 한동안 시작되지 않으면(재생이 막힌 폰 등) 한 줄 설명을 "서비스 한마디" 줄로 바꿉니다.
  // 처음 줄 「…手紙を入れると」는 뒷줄과 이어지는 문장이라, 영상 없이 그대로 멈춰 있으면 어색합니다
  useEffect(() => {
    if (playing) return;
    const timer = window.setTimeout(() => {
      shownLine.current = IDLE_LINE;
      setScene(IDLE_LINE);
    }, IDLE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [playing, setScene]);

  // 화면 준비가 끝난 순간(이 효과가 처음 도는 때) 영상 주소를 넣어 받기 시작합니다
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 화면 준비 뒤에 한 번만 영상 받기를 시작하는 효과입니다
    setSrc(VIDEO_SRC);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;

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
  }, [src]);

  return (
    // 바탕에 첫 장면 그림을 깔아 둡니다. 영상이 재생되기 전(또는 막혔을 때)에는 이 그림이 보입니다
    <div className="relative h-full w-full">
      {/* 💡 CSS 배경 대신 <img>: 브라우저가 HTML을 읽자마자 발견해서 바로 받습니다(fetchPriority="high": 가장 먼저).
          꾸밈용 그림이라 alt를 비워 화면 읽기 도구가 읽지 않게 합니다 */}
      {/* eslint-disable-next-line @next/next/no-img-element -- 이미 화면 크기에 맞춘 그림이라 변환 없이 그대로 씁니다 */}
      <img
        src={POSTER_SRC}
        alt=""
        aria-hidden="true"
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <video
        ref={videoRef}
        // - muted + playsInline: 휴대폰(특히 아이폰·앱 안 브라우저)에서 소리 없이 저절로 재생되기 위한 조건입니다
        // - poster: 영상을 받는 동안 먼저 보이는 첫 장면 그림
        // - object-cover: 화면 비율이 달라도 빈틈 없이 꽉 채웁니다(넘치는 부분은 잘림)
        // - aria-hidden: 꾸밈용 영상이라 화면 읽기 도구가 읽지 않게 합니다
        // - landing-video: 막혔을 때 뜨는 아이폰 기본 ▶ 버튼을 숨기는 표시(app/globals.css)
        // - playing 전에는 opacity-0(투명): 막혔을 때 ▶ 버튼까지 함께 안 보이게 합니다
        className={`landing-video relative h-full w-full object-cover transition-opacity duration-300 ${playing ? "opacity-100" : "opacity-0"}`}
        src={src}
        poster={POSTER_SRC}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        // 재생 시각이 바뀔 때마다(1초에 4번쯤) 불립니다.
        //  - 직전엔 별 시각 전이었고 지금은 지났으면 → 로고 빛내기
        //    (반복 재생으로 0초로 돌아가면 lastTime이 다시 작아져서, 다음 바퀴에도 또 빛납니다)
        //  - 장면이 바뀌었으면 로고 아래 한 줄을 바꿉니다
        onTimeUpdate={(e) => {
          const now = e.currentTarget.currentTime;
          if (lastTime.current < STAR_AT && now >= STAR_AT) bump();
          lastTime.current = now;
          showLine(lineAt(now));
        }}
        // 영상이 실제로 움직이기 시작한 순간 → 영상을 보이게 하고, 한 줄 설명도 지금 장면에 맞춥니다
        onPlaying={(e) => {
          setPlaying(true);
          showLine(lineAt(e.currentTarget.currentTime));
        }}
      />
    </div>
  );
}
