// 감정표현 아이콘 (12.2: 아이폰 기본 이모지 대신 직접 그린 아이콘).
// 💡 기본 이모지는 휴대폰 회사마다 모양·색이 달라 촌스러워 보인다는 피드백이 있어,
//    서비스 색(남색·빨강·금색·초록)으로 같은 굵기의 선과 면을 써서 그렸습니다.
//    그림 파일이 아니라 코드(SVG)라서 받을 파일이 없고, 크기를 키워도 깨지지 않습니다.

import type { EmoteKind } from "@/lib/village/emotes";

const NAVY = "#232b52";
const RED = "#d9534a";
const GOLD = "#e9b53c";
const GREEN = "#3f7f62";
const ICE = "#3a7cb8";

interface EmoteIconProps {
  kind: EmoteKind;
  /** 한 변의 크기(px) */
  size?: number;
}

export function EmoteIcon({ kind, size = 26 }: EmoteIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[kind]}
    </svg>
  );
}

const ICONS: Record<EmoteKind, React.ReactNode> = {
  // 👋 안녕: 손바닥 + 흔드는 선 두 줄
  hello: (
    <g stroke={NAVY} strokeWidth={1.8}>
      <path d="M8.5 12.5V6.8a1.4 1.4 0 0 1 2.8 0v4.7" fill="#fbe3d3" />
      <path d="M11.3 11.2V5.2a1.4 1.4 0 0 1 2.8 0v6" fill="#fbe3d3" />
      <path d="M14.1 11.5V6.4a1.4 1.4 0 0 1 2.8 0v6.8" fill="#fbe3d3" />
      <path
        d="M8.5 12.5v-1a1.4 1.4 0 0 0-2.8 0v3.2a6.8 6.8 0 0 0 6.8 6.8h.6a5.7 5.7 0 0 0 5.7-5.7v-3a1.4 1.4 0 0 0-2.8 0"
        fill="#fbe3d3"
      />
      <path d="M4 6.5c.6-1.4 1.6-2.4 3-3" stroke={GOLD} />
      <path d="M2.6 4.6c.5-1 1.1-1.7 2-2.2" stroke={GOLD} />
    </g>
  ),
  // 🥰 좋아: 꽉 찬 하트 + 작은 반짝임
  like: (
    <g>
      <path d="M12 20.5s-8-4.9-8-10.9A4.5 4.5 0 0 1 12 6.9a4.5 4.5 0 0 1 8 2.7c0 6-8 10.9-8 10.9z" fill={RED} />
      <path d="M7.6 9.2a2 2 0 0 1 1.9-1.6" stroke="#ffffff" strokeWidth={1.6} opacity={0.8} />
    </g>
  ),
  // 🎉 축하: 금색 고깔 + 빨강·초록 종이 조각
  party: (
    <g>
      <path d="M3.5 20.5l4.8-12.2 7.4 7.4z" fill={GOLD} stroke={NAVY} strokeWidth={1.6} />
      <path d="M6.2 14.2l3.6 3.6" stroke={NAVY} strokeWidth={1.4} />
      <path d="M14 3.2v2.6" stroke={RED} strokeWidth={1.8} />
      <path d="M20.8 10h-2.6" stroke={GREEN} strokeWidth={1.8} />
      <path d="M18.8 5.2l-1.8 1.8" stroke={GOLD} strokeWidth={1.8} />
      <circle cx="19.5" cy="15" r="1.1" fill={RED} />
      <circle cx="10" cy="4.5" r="1" fill={GREEN} />
    </g>
  ),
  // 🙇 고마워: 금색 별 + 작은 별 (꾸벅할 때 효과와 같은 별)
  thanks: (
    <g>
      <path d="M10.5 3.5l1.9 5.6 5.6 1.9-5.6 1.9-1.9 5.6-1.9-5.6L3 11l5.6-1.9z" fill={GOLD} stroke="#c4902a" strokeWidth={1.2} />
      <path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill={GOLD} />
    </g>
  ),
  // 🥶 추워: 파란 눈송이
  cold: (
    <g stroke={ICE} strokeWidth={1.8}>
      <path d="M12 2.5v19" />
      <path d="M3.8 7.2l16.4 9.6" />
      <path d="M3.8 16.8l16.4-9.6" />
      <path d="M9.6 4.2L12 6.3l2.4-2.1" />
      <path d="M9.6 19.8l2.4-2.1 2.4 2.1" />
      <path d="M4.3 10.5l3.1-.6-1-3" />
      <path d="M19.7 13.5l-3.1.6 1 3" />
      <path d="M4.3 13.5l3.1.6-1 3" />
      <path d="M19.7 10.5l-3.1-.6 1-3" />
    </g>
  ),
  // ❗ 놀람: 굵은 빨간 느낌표 + 양옆 짧은 선
  wow: (
    <g>
      <rect x="10.2" y="3" width="3.6" height="12" rx="1.8" fill={RED} />
      <circle cx="12" cy="19.2" r="2" fill={RED} />
      <path d="M5.5 5.5l1.8 2" stroke={NAVY} strokeWidth={1.8} />
      <path d="M18.5 5.5l-1.8 2" stroke={NAVY} strokeWidth={1.8} />
    </g>
  ),
};
