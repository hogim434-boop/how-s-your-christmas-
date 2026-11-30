"use client";

// 장식 단계가 올라간 순간, 화면 위쪽에 잠깐 뜨는 "레벨 업" 연출입니다.
// 예: 작은 폭죽이 팡팡 터지면서 "40% 달성!" 글자가 톡 튀어나오고, 그 아래에 새 장식 이름이 뜹니다.
//
// 💡 11.29 미팅(#22)에서 바꾼 것
//    전에는 크림색(흰색) 말풍선 카드 안에 글자를 넣었는데, 게임에서 레벨이 오를 때처럼
//    "작은 폭죽 + 글자"만 뜨도록 바꾸고 말풍선 바탕은 뺐습니다.
//    바탕이 없어도 낮(밝은 눈밭)·밤(어두운 하늘) 어디서나 읽히게, 글자에 남색 테두리를 둘렀습니다.
//
// 💡 폭죽은 3D가 아니라 화면 위에 얹는 작은 점(HTML)입니다. 점 40개쯤을 CSS로만 움직여서
//    3D 장면의 그리기 부담을 늘리지 않습니다. (움직임 정의는 app/globals.css의 levelup-*)
//
// data의 id가 바뀔 때마다 다시 나타나고, 4초 뒤 onDone을 불러 스스로 사라집니다.

import { useEffect, type CSSProperties } from "react";
import { UI_COLORS } from "@/lib/village/theme";

/** label: 앞에 붙는 말 또는 한 줄 문구 / names: 새 장식 이름 (트리 장식 단계에서는 빈 글자) */
export type LevelUpData = { id: number; title: string; label: string; names: string };

interface LevelUpEffectProps {
  data: LevelUpData | null;
  onDone: () => void;
}

/** 화면에 떠 있는 시간(ms). 끝나기 0.5초 전부터 서서히 사라집니다 (globals.css의 levelup-leave와 맞춤) */
const SHOW_MS = 4000;

/** 폭죽 색 (금색·빨강·초록·하늘·분홍) */
const SPARK_COLORS = ["#ffd45c", "#ff6b5e", "#6fdc8c", "#7cc4ff", "#ff9ac8"];
/** 폭죽 한 번에 퍼지는 점 수 */
const SPARKS_PER_BURST = 10;
/**
 * 작은 폭죽들: 글자 둘레에서 조금씩 시간차를 두고 터집니다.
 * x·y: 글자 상자 안에서의 자리(%), delay: 몇 초 뒤에 터질지, reach: 점이 퍼지는 거리(px), color: 시작 색 순번
 */
const BURSTS = [
  { x: 10, y: 34, delay: 0, reach: 44, color: 0 },
  { x: 90, y: 24, delay: 0.16, reach: 48, color: 1 },
  { x: 28, y: -10, delay: 0.34, reach: 38, color: 3 },
  { x: 74, y: 84, delay: 0.5, reach: 40, color: 2 },
  { x: 52, y: 4, delay: 0.72, reach: 54, color: 4 },
] as const;

/** 글자 테두리: 바탕(말풍선) 없이도 읽히게, 여덟 방향으로 남색 그림자를 겹쳐 테두리처럼 만듭니다 */
function outline(width: number): string {
  const color = UI_COLORS.navy;
  const steps = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7],
  ];
  const edge = steps.map(([x, y]) => `${(x * width).toFixed(1)}px ${(y * width).toFixed(1)}px 0 ${color}`);
  // 마지막 한 겹은 아래로 번지는 부드러운 그림자 (글자가 살짝 떠 보이게)
  return [...edge, `0 ${width + 1}px ${width * 3}px rgba(20,26,54,0.45)`].join(", ");
}

/** 작은 폭죽 하나: 가운데에서 점들이 사방으로 퍼지며 사라집니다 */
function Burst({ x, y, delay, reach, color }: (typeof BURSTS)[number]) {
  return (
    <span className="absolute h-0 w-0" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden="true">
      {Array.from({ length: SPARKS_PER_BURST }, (_, i) => {
        const tint = SPARK_COLORS[(color + (i % 2)) % SPARK_COLORS.length];
        return (
          <span
            key={i}
            // motion-reduce:hidden: "움직임 줄이기"를 켠 기기에서는 폭죽을 아예 그리지 않습니다
            className="absolute -left-[3.5px] -top-[3.5px] h-[7px] w-[7px] rounded-full opacity-0 motion-safe:animate-[levelup-spark_900ms_cubic-bezier(0.1,0.7,0.3,1)_both] motion-reduce:hidden"
            style={
              {
                backgroundColor: tint,
                // 점 둘레의 색 번짐: 불꽃처럼 빛나 보이게 합니다
                boxShadow: `0 0 8px 2px ${tint}`,
                animationDelay: `${delay}s`,
                // 점마다 퍼지는 방향과 거리 (한 바퀴를 점 수로 나눔. 하나 걸러 조금 짧게 → 둥근 꽃 모양)
                "--spark-angle": `${(360 / SPARKS_PER_BURST) * i + color * 14}deg`,
                "--spark-reach": `${i % 2 === 0 ? reach : reach * 0.62}px`,
              } as CSSProperties
            }
          />
        );
      })}
    </span>
  );
}

export function LevelUpEffect({ data, onDone }: LevelUpEffectProps) {
  useEffect(() => {
    if (!data) return;
    const timer = setTimeout(onDone, SHOW_MS);
    return () => clearTimeout(timer);
  }, [data, onDone]);

  if (!data) return null;
  return (
    // role="status": 화면 읽기 도구가 내용을 읽어 줍니다. key: 연달아 올라가면 연출을 처음부터 다시 보여 줍니다
    <div
      key={data.id}
      role="status"
      className="relative mx-auto flex max-w-full flex-col items-center gap-1 px-6 py-3 text-center motion-safe:animate-[levelup-leave_500ms_ease-in_3500ms_forwards]"
    >
      {BURSTS.map((burst, i) => (
        <Burst key={i} {...burst} />
      ))}
      {/* "40% 달성!": 금색 글자가 작게 시작해 살짝 넘치게 커졌다가 제 크기로 돌아옵니다 */}
      <p
        className="text-[28px] font-extrabold leading-tight tracking-wide motion-safe:animate-[levelup-pop_520ms_cubic-bezier(0.2,0.9,0.3,1)_both]"
        style={{ color: "#ffd45c", textShadow: outline(2.5) }}
      >
        {data.title}
      </p>
      {/* 새 장식 이름 (트리 장식 단계에서는 "장식이 추가되었습니다." 한 줄): 글자가 뜬 뒤 조금 늦게 따라 나옵니다 */}
      <p
        className="text-pretty text-sm font-bold motion-safe:animate-[levelup-pop_420ms_cubic-bezier(0.2,0.9,0.3,1)_260ms_both] [&:lang(ko)]:break-keep"
        style={{ color: UI_COLORS.cream, textShadow: outline(1.5) }}
      >
        {data.names ? (
          <>
            <span className="opacity-80">{data.label}</span> {data.names}
          </>
        ) : (
          data.label
        )}
      </p>
    </div>
  );
}
