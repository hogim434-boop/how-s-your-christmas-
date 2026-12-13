"use client";
// 소개 페이지의 대표 장면: 스크롤하면 같은 마을이 이브 밤에서 25일 아침으로 바뀝니다 (12.13)
//
// 원리: 같은 카메라 자리에서 찍은 밤 사진과 아침 사진을 겹쳐 두고, 위에 있는 아침 사진을 서서히 나타나게 합니다.
//  - 이 부품은 "얼마나 스크롤했는지"(0~1)만 계산해 CSS 변수로 넘기고, 나타나는 정도는 press.css가 정합니다.
//  - 💡 CSS만으로 하는 방법(animation-timeline)도 있지만, 아직 모르는 아이폰이 많아서 직접 계산합니다.
//  - "동작 줄이기"를 켠 사람에게는 움직임 없이 아침 장면만 보여 줍니다 (CSS에서 처리).

import { useEffect, useRef } from "react";
import "./press.css";

/** 값을 0~1 사이로 자르기 */
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function DawnScene({ title, body }: { title: string; body: string }) {
  const ref = useRef<HTMLElement>(null);
  // 긴 문장은 쉼표 뒤에서 줄을 나눕니다 (예: "크리스마스까지 몰래 쓰고," / "그날 함께 열어요.")
  const lines = body.match(/[^,、]+[,、]?/g) ?? [body];

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const t = clamp01(-rect.top / Math.max(1, rect.height - window.innerHeight));
      // 하늘이 밝아지는 정도: 처음과 끝은 천천히, 가운데는 빠르게
      const x = clamp01((t - 0.22) / 0.46);
      el.style.setProperty("--dawn", String(x * x * (3 - 2 * x)));
      // 밤 문구는 밝아지기 전에 사라지고, 아침 문구는 다 밝아진 뒤에 나타납니다 (어중간한 색 위에서 글자가 안 읽히지 않게)
      el.style.setProperty("--eve-text", String(1 - clamp01((t - 0.2) / 0.12)));
      el.style.setProperty("--morning-text", String(clamp01((t - 0.6) / 0.14)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section ref={ref} className="press-dawn">
      <div className="press-dawn-stage">
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet="/press/eve-tall.webp" />
          <img src="/press/eve-wide.webp" alt="" loading="lazy" className="press-scene" />
        </picture>
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet="/press/morning-tall.webp" />
          <img src="/press/morning-wide.webp" alt="" loading="lazy" className="press-scene press-morning" />
        </picture>
        <div className="press-sunrise" aria-hidden="true" />
        <div className="press-dawn-text">
          <h2 className="press-morning-text">{title}</h2>
          <p className="press-eve-text">
            {lines.map((line) => (
              <span key={line}>{line.trim()} </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
