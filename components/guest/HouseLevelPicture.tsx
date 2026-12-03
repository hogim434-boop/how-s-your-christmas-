// 마을 밖 편지로 바뀌는 "내 집"을 단계(0~5)마다 2D 그림으로 보여 줍니다. (안 B "과자집으로 변해 가는 집", 12.3)
// 3D 없이 SVG(그림을 코드로 그리는 방식)만 써서, 인스타 앱 안의 브라우저에서도 바로 뜹니다.
// 앞 단계의 꾸밈은 다음 단계에도 그대로 남습니다 (쌓이는 방식).
//  - Lv1: 창문 불빛·현관 리스·랜턴
//  - Lv2: 줄무늬 사탕 지붕·지붕 전구 줄·굴뚝 연기
//  - Lv3: 쿠키 벽+하얀 아이싱·지붕 젤리·사탕 문·지팡이 사탕·진저브레드 맨
//  - Lv4: 분홍 지붕 과자 탑·롤리팝·랜턴 길
//  - Lv5: 황금 지붕·큰 별·오로라·반짝이
// 3D 집의 짝: components/village/GuestHouseDecor.tsx (단계 기준은 lib/guest/levels.ts)

import { useId } from "react";

interface HouseLevelPictureProps {
  level: number;
  className?: string;
  /** 화면 읽기 도구가 읽을 설명 */
  label?: string;
}

const LIGHT_COLORS = ["#ff5a6e", "#ffd34d", "#5ad18a", "#5aa8ff"];
const GUMDROP_COLORS = ["#ff6f91", "#7bd389", "#ffc94d", "#8fb8ff"];

export function HouseLevelPicture({ level, className, label }: HouseLevelPictureProps) {
  // 한 화면에 그림이 여러 장 있어도 무늬 이름이 겹치지 않게 고유한 이름을 씁니다
  const id = useId().replace(/:/g, "");
  const lv = Math.max(0, Math.min(5, Math.floor(level)));

  const wall = lv >= 3 ? "#d6a062" : "#efe3cf";
  const roof = lv >= 5 ? `url(#gold-${id})` : lv >= 2 ? `url(#candy-${id})` : "#7c4d3b";
  const windowFill = lv >= 1 ? "#ffd66b" : "#3b4763";

  return (
    <svg viewBox="0 0 240 200" className={className} role="img" aria-label={label}>
      <defs>
        {/* 빨강·흰 줄무늬 사탕 지붕 */}
        <pattern id={`candy-${id}`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="14" height="14" fill="#ffffff" />
          <rect width="7" height="14" fill="#e2475c" />
        </pattern>
        {/* 금빛·흰 줄무늬 (Lv5 황금 지붕) */}
        <pattern id={`gold-${id}`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="14" height="14" fill="#fff4cf" />
          <rect width="7" height="14" fill="#e7b33d" />
        </pattern>
        {/* 창문 불빛 번짐 (진짜 조명 대신 흐린 노란 원) */}
        <radialGradient id={`glow-${id}`}>
          <stop offset="0" stopColor="#ffd66b" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffd66b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`aurora-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#5ef0c0" stopOpacity="0" />
          <stop offset="0.3" stopColor="#5ef0c0" stopOpacity="0.55" />
          <stop offset="0.7" stopColor="#b98bff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#b98bff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Lv5 오로라: 하늘에 흐르는 빛 띠 */}
      {lv >= 5 && (
        <path d="M0 40 C 60 10, 120 60, 240 20 L 240 45 C 130 80, 70 35, 0 65 Z" fill={`url(#aurora-${id})`} />
      )}

      {/* 땅 */}
      <ellipse cx="120" cy="182" rx="118" ry="14" fill="#ffffff" opacity="0.85" />

      {/* Lv4 과자 탑 (집 오른쪽) */}
      {lv >= 4 && (
        <g>
          <rect x="184" y="84" width="34" height="92" rx="3" fill={wall} />
          <path d="M184 86 q4.25 6 8.5 0 q4.25 6 8.5 0 q4.25 6 8.5 0 q4.25 6 8.5 0" fill="none" stroke="#fff" strokeWidth="3" />
          <polygon points="178,86 224,86 201,34" fill={lv >= 5 ? "#e7b33d" : "#f58db5"} />
          <rect x="195" y="112" width="12" height="16" rx="6" fill={windowFill} />
        </g>
      )}

      {/* 굴뚝 (지붕 뒤) */}
      <rect x="146" y="52" width="15" height="34" fill="#9a5f48" />
      {/* Lv2 굴뚝 연기 */}
      {lv >= 2 && (
        <g fill="#ffffff" opacity="0.8">
          <circle cx="156" cy="42" r="6" />
          <circle cx="163" cy="30" r="7.5" />
          <circle cx="158" cy="16" r="9" />
        </g>
      )}

      {/* 벽 */}
      <rect x="62" y="96" width="112" height="80" fill={wall} />
      {/* 지붕 */}
      <polygon points="50,100 118,42 186,100" fill={roof} />
      {/* Lv3 아이싱: 지붕 처마를 따라 하얀 물결 */}
      {lv >= 3 && (
        <path
          d="M50 100 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0 q6 9 12 0"
          fill="#ffffff"
        />
      )}
      {/* Lv3 지붕 위 젤리 */}
      {lv >= 3 &&
        [
          [86, 76],
          [108, 60],
          [130, 62],
          [152, 80],
        ].map(([x, y], i) => <path key={i} d={`M${x - 6} ${y} a6 6 0 0 1 12 0 Z`} fill={GUMDROP_COLORS[i]} />)}
      {/* Lv2 지붕 전구 줄: 처마 두 변을 따라 알록달록한 점 */}
      {lv >= 2 &&
        Array.from({ length: 13 }, (_, i) => {
          const t = i / 12;
          const x = t < 0.5 ? 50 + (118 - 50) * (t * 2) : 118 + (186 - 118) * ((t - 0.5) * 2);
          const y = t < 0.5 ? 100 - 58 * (t * 2) : 42 + 58 * ((t - 0.5) * 2);
          return <circle key={i} cx={x} cy={y} r="3" fill={LIGHT_COLORS[i % LIGHT_COLORS.length]} />;
        })}

      {/* 창문 (Lv1부터 불이 켜지고 빛이 번짐) */}
      {lv >= 1 && <circle cx="85" cy="122" r="22" fill={`url(#glow-${id})`} />}
      {lv >= 1 && <circle cx="151" cy="122" r="22" fill={`url(#glow-${id})`} />}
      <rect x="74" y="111" width="22" height="22" rx="3" fill={windowFill} stroke="#6b4433" strokeWidth="2" />
      <rect x="140" y="111" width="22" height="22" rx="3" fill={windowFill} stroke="#6b4433" strokeWidth="2" />

      {/* 문 (Lv3부터 사탕 테두리) */}
      <rect x="106" y="132" width="24" height="44" rx="10" fill="#8c5a3c" stroke={lv >= 3 ? "#ff7aa2" : "none"} strokeWidth="4" />
      {/* Lv1 리스 */}
      {lv >= 1 && (
        <g>
          <circle cx="118" cy="146" r="7" fill="none" stroke="#2f8f5b" strokeWidth="4" />
          <circle cx="118" cy="152" r="2" fill="#e2475c" />
        </g>
      )}
      {/* Lv1 랜턴 (문 왼쪽) */}
      {lv >= 1 && (
        <g>
          <rect x="96" y="150" width="6" height="10" rx="1.5" fill="#ffd66b" stroke="#3b3b3b" strokeWidth="1.2" />
          <circle cx="99" cy="155" r="9" fill={`url(#glow-${id})`} />
        </g>
      )}

      {/* Lv3 지팡이 사탕 (집 왼쪽) */}
      {lv >= 3 && (
        <path d="M44 178 V150 a7 7 0 0 1 14 0" fill="none" stroke="#e2475c" strokeWidth="5" strokeDasharray="5 4" strokeLinecap="round" />
      )}
      {/* Lv3 진저브레드 맨 */}
      {lv >= 3 && (
        <g fill="#b8743d">
          <circle cx="30" cy="150" r="6" />
          <rect x="24" y="155" width="12" height="16" rx="5" />
          <rect x="18" y="158" width="24" height="5" rx="2.5" />
          <circle cx="28" cy="149" r="1" fill="#fff" />
          <circle cx="32" cy="149" r="1" fill="#fff" />
        </g>
      )}
      {/* Lv4 롤리팝 정원 */}
      {lv >= 4 &&
        [
          [12, 150, "#ff6f91"],
          [228, 152, "#7bd389"],
        ].map(([x, y, c], i) => (
          <g key={i}>
            <rect x={Number(x) - 1.5} y={Number(y)} width="3" height={176 - Number(y)} fill="#ffffff" />
            <circle cx={x} cy={y} r="9" fill={String(c)} stroke="#ffffff" strokeWidth="2.5" />
          </g>
        ))}
      {/* Lv4 랜턴 길: 문 앞 작은 불빛 */}
      {lv >= 4 &&
        [96, 140].map((x) => (
          <g key={x}>
            <circle cx={x} cy="186" r="8" fill={`url(#glow-${id})`} />
            <circle cx={x} cy="186" r="2.5" fill="#ffd66b" />
          </g>
        ))}

      {/* Lv5 큰 별과 반짝이 */}
      {lv >= 5 && (
        <g>
          <circle cx="118" cy="32" r="20" fill={`url(#glow-${id})`} />
          <polygon
            points="118,16 122,27 134,27 124,34 128,46 118,39 108,46 112,34 102,27 114,27"
            fill="#ffd34d"
            stroke="#fff6cc"
            strokeWidth="1.5"
          />
          {[
            [30, 40],
            [70, 30],
            [176, 24],
            [215, 60],
            [40, 95],
          ].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 5} L${x + 1.5} ${y} L${x} ${y + 5} L${x - 1.5} ${y} Z M${x - 5} ${y} L${x} ${y + 1.5} L${x + 5} ${y} L${x} ${y - 1.5} Z`} fill="#fff6cc" />
          ))}
        </g>
      )}
    </svg>
  );
}
