// 마을 밖 편지로 바뀌는 "내 집"을 단계(0~5)마다 2D 그림으로 보여 줍니다. (12.4 사용자 지정 4차 디자인, 같은 날 5·6차 다듬기)
// 3D 없이 SVG(그림을 코드로 그리는 방식)만 써서, 인스타 앱 안의 브라우저에서도 바로 뜹니다.
// 앞 단계의 꾸밈은 다음 단계에도 그대로 남습니다 (쌓이는 방식).
//  - Lv1: 대문 앞 나무 마루(앞면 계단, 양옆 낮은 난간·가랜드) + 창문 불빛
//  - Lv2: 처마·박공을 따라 처진 전선에 큼직한 알록달록 파티 전구
//  - Lv3: 지붕 처마에 걸터앉은 엘프 한 쌍 (12.4 사용자 선택 A: 빨간 고깔 모자·빨강 줄무늬 옷, 남자 엘프가 손 흔듦)
//  - Lv4: 통나무 2층집 (월넛 원목, 12.4 사용자 확정). 지붕·전구·엘프·별이 한 층 위로 올라감
//  - Lv5: 지붕 끝 금빛 오각 별
// 굴뚝 연기는 어느 단계든 원래 회색 연기 그대로입니다.
// 3D 집의 짝: components/village/GuestHouseDecor.tsx · guestHouseShapes.ts (단계 기준은 lib/guest/levels.ts)
//
// 💡 그림은 비스듬히 위에서 본 통나무집입니다. 좌표는 "그림판 시안"(12.3)과 같습니다.
//    그림 내용은 단계 숫자로만 만들어지는 고정된 모양이라(사용자 글자가 들어가지 않음) 글자로 만든 SVG를 그대로 넣습니다.

import { useMemo } from "react";

interface HouseLevelPictureProps {
  level: number;
  className?: string;
  /** 화면 읽기 도구가 읽을 설명 */
  label?: string;
}

type Pt = [number, number];

const f = (n: number) => n.toFixed(1);
const pts = (a: Pt[]) => a.map((p) => `${f(p[0])},${f(p[1])}`).join(" ");
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** 집 뼈대의 주요 점: 앞 박공 왼쪽 끝·앞 꼭대기·앞 처마 끝·뒤 처마 끝·뒤 꼭대기·처마 아랫선·박공 가운데 */
const G = {
  Le: [36, 129] as Pt,
  P1: [80, 80] as Pt,
  P2: [124, 129] as Pt,
  P3: [196, 111] as Pt,
  P4: [152, 62] as Pt,
  e1: [124, 135] as Pt,
  e2: [196, 117] as Pt,
  W: [80, 111] as Pt,
};

/** 2층집에서 지붕이 올라가는 높이 (그림 좌표) */
const UPPER = 28;
/** 2층집(월넛 원목) 벽 색: 앞면·옆면·통나무 줄·모서리 기둥 (3D House.tsx의 WALNUT #a7826d와 같은 계열) */
const WALNUT = { front: "#a7826d", side: "#86634f", line: "#5a3d2b", post: "#6e4c38" };
/** 1층집 벽 색 */
const PINE = { front: "#b8743f", side: "#9a5c31", line: "#7a4424", post: "#874c27" };

/** 굴뚝 연기 (지붕과 함께 올라감) */
function smoke(): string {
  return `<g fill="#c4ccd6" opacity=".75"><circle cx="170" cy="50" r="6"/><circle cx="178" cy="38" r="8"/><circle cx="190" cy="25" r="9"/></g>`;
}

/** 통나무집 벽·창·문 (lit: 창문 불빛, tall: 2층집 — 벽이 한 층 높아지고 월넛 원목) */
function walls(lit: boolean, tall: boolean): string {
  const up = tall ? UPPER : 0;
  const c = tall ? WALNUT : PINE;
  const A: Pt = [44, 178], B: Pt = [116, 178], C: Pt = [116, 124 - up], D: Pt = [44, 124 - up], Gp: Pt = [80, 88 - up], E: Pt = [186, 160], F: Pt = [186, 106 - up];
  const glass = lit ? "#ffd36b" : "#34485c";
  let s = `<ellipse cx="118" cy="183" rx="94" ry="11" fill="#000" opacity=".1"/>`;
  s += `<polygon points="${pts([C, F, E, B])}" fill="${c.side}"/><polygon points="${pts([A, B, C, Gp, D])}" fill="${c.front}"/>`;
  let lines = "";
  for (let y = 133 - up; y < 176; y += 9) lines += `<line x1="44" y1="${y}" x2="116" y2="${y}"/><line x1="116" y1="${y}" x2="186" y2="${y - 18}"/>`;
  s += `<g stroke="${c.line}" stroke-width="1.4" opacity=".45">${lines}</g>`;
  const win = (q: Pt[]) => `<polygon points="${pts(q)}" fill="${glass}" stroke="#2f6b4a" stroke-width="2.2" stroke-linejoin="round"/>`;
  const front = (y: number) => win([[88, y], [106, y], [106, y + 16], [88, y + 16]]) + `<path d="M97,${y}V${y + 16}M88,${y + 8}H106" stroke="#2f6b4a" stroke-width="1.3"/>`;
  s += front(140);
  s += win([[130, 141], [148, 136.4], [148, 152.4], [130, 157]]) + win([[160, 133.4], [176, 129.3], [176, 145.3], [160, 149.4]]);
  if (tall) {
    // 2층 창문 (앞 1, 옆 2)
    s += front(140 - UPPER - 4);
    s += win([[130, 141 - UPPER - 4], [148, 136.4 - UPPER - 4], [148, 152.4 - UPPER - 4], [130, 157 - UPPER - 4]]);
    s += win([[160, 133.4 - UPPER - 4], [176, 129.3 - UPPER - 4], [176, 145.3 - UPPER - 4], [160, 149.4 - UPPER - 4]]);
  }
  s += `<path d="M56,178V153Q65,143 74,153V178Z" fill="#6b3a22" stroke="#4d2915" stroke-width="1.5"/><circle cx="70.5" cy="166" r="1.4" fill="#f2c14e"/>`;
  s += `<g fill="${c.post}"><rect x="40.5" y="${122 - up}" width="7" height="${58 + up}" rx="2"/><rect x="112.5" y="${122 - up}" width="7" height="${58 + up}" rx="2"/><rect x="182.5" y="${104 - up}" width="7" height="${58 + up}" rx="2"/></g>`;
  return s;
}

/** 눈 덮인 지붕 + 굴뚝 (2층집이면 바깥에서 통째로 올림) */
function roof(): string {
  const { Le, P1, P2, P3, P4 } = G;
  let s = `<polygon points="${pts([P2, P3, [P3[0], P3[1] + 6], [P2[0], P2[1] + 6]])}" fill="#2e8c7e"/>`;
  s += `<polygon points="${pts([P1, P2, P3, P4])}" fill="#f3f6fa" stroke="#00000022"/>`;
  s += `<polyline points="${pts([Le, P1, P2])}" fill="none" stroke="#2e8c7e" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>`;
  s += `<polyline points="${pts([[Le[0] + 2, Le[1] - 3], [P1[0], P1[1] - 3.5], [P2[0] - 2, P2[1] - 3]])}" fill="none" stroke="#fff" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  s += `<polygon points="${pts([[160, 70], [172, 67], [172, 93], [160, 97]])}" fill="#8e95a1"/><polygon points="${pts([[157, 68], [175, 63.5], [175, 69], [157, 73.5]])}" fill="#6c7280"/>`;
  return s;
}

/** 엘프 색 (3D 엘프 시안 A와 같은 색) */
const ELF = { hat: "#c9302c", white: "#fbf3e4", top: "#d4453e", green: "#3f7f62", skin: "#f5c9a8", eye: "#2b2320", cheek: "#f2a0a0" };

/**
 * 엘프 한 명 (seat: 엉덩이 자리). 지붕 처마에 걸터앉아 다리를 처마 아래로 늘어뜨림.
 * hair: 머리 색 / girl: 긴 머리 / wave: 바깥 팔을 들어 손 흔들기
 */
function elf([x, y]: Pt, hair: string, girl: boolean, wave: boolean): string {
  let s = "";
  const hy = y - 16.5;
  // 여자 엘프의 긴 뒷머리: 몸보다 먼저 그려 몸 뒤로 양옆만 보이게 (나중에 그리면 얼굴 아래가 수염처럼 보임)
  if (girl) s += `<path d="M${f(x - 7.6)},${f(hy)}Q${f(x - 9.2)},${f(hy + 12)} ${f(x - 6)},${f(hy + 14)}H${f(x + 6)}Q${f(x + 9.2)},${f(hy + 12)} ${f(x + 7.6)},${f(hy)}Z" fill="${hair}"/>`;
  // 늘어진 다리: 빨강·흰 줄무늬 타이츠 + 끝이 말린 빨간 신발
  for (const dx of [-2.6, 2.6]) {
    s += `<line x1="${f(x + dx)}" y1="${f(y)}" x2="${f(x + dx * 1.2)}" y2="${f(y + 8)}" stroke="${ELF.white}" stroke-width="3.2" stroke-linecap="round"/>`;
    s += `<line x1="${f(x + dx)}" y1="${f(y + 1.5)}" x2="${f(x + dx * 1.1)}" y2="${f(y + 4)}" stroke="${ELF.hat}" stroke-width="3.3"/>`;
    s += `<ellipse cx="${f(x + dx * 1.25)}" cy="${f(y + 9.5)}" rx="2.6" ry="2" fill="${ELF.hat}"/><circle cx="${f(x + dx * 1.25 + 1.2)}" cy="${f(y + 7.8)}" r="0.9" fill="#f0c24a"/>`;
  }
  // 몸: 빨간 줄무늬 윗옷 + 초록 원피스/반바지 + 잎 깃
  s += `<path d="M${f(x - 5.2)},${f(y + 1)}Q${f(x)},${f(y + 3.5)} ${f(x + 5.2)},${f(y + 1)}L${f(x + 4.4)},${f(y - 2)}H${f(x - 4.4)}Z" fill="${ELF.green}"/>`;
  s += `<rect x="${f(x - 4.6)}" y="${f(y - 9.5)}" width="9.2" height="8" rx="3.2" fill="${ELF.top}"/>`;
  s += `<path d="M${f(x - 4.4)},${f(y - 6)}H${f(x + 4.4)}M${f(x - 4.4)},${f(y - 3.4)}H${f(x + 4.4)}" stroke="${ELF.white}" stroke-width="1.1"/>`;
  s += `<path d="M${f(x - 3.4)},${f(y - 9.6)}l1.2,2l1.1,-2l1.1,2l1.1,-2l1.1,2l1.1,-2" fill="none" stroke="${ELF.green}" stroke-width="1.2" stroke-linejoin="round"/>`;
  // 팔: 손 흔드는 팔은 어깨보다 조금 위로, 아니면 무릎 쪽
  const arm = (side: number, up: boolean) => {
    const sx = x + side * 4.4, sy = y - 8;
    const hx = up ? sx + side * 4.5 : sx + side * 1.5, hy = up ? sy - 4 : sy + 6;
    return `<line x1="${f(sx)}" y1="${f(sy)}" x2="${f(hx)}" y2="${f(hy)}" stroke="${ELF.top}" stroke-width="2.6" stroke-linecap="round"/><circle cx="${f(hx)}" cy="${f(hy)}" r="1.5" fill="${ELF.skin}"/>`;
  };
  s += arm(-1, false) + arm(1, wave);
  // 머리: 뾰족 귀 → 얼굴 → 앞머리
  for (const side of [-1, 1]) s += `<path d="M${f(x + side * 6.5)},${f(hy - 1)}L${f(x + side * 11.5)},${f(hy - 4)}L${f(x + side * 7)},${f(hy + 2.5)}Z" fill="${ELF.skin}"/>`;
  s += `<ellipse cx="${f(x)}" cy="${f(hy)}" rx="7.4" ry="6.8" fill="${ELF.skin}"/>`;
  s += `<path d="M${f(x - 7.4)},${f(hy - 0.5)}Q${f(x - 6)},${f(hy - 7)} ${f(x)},${f(hy - 7)}Q${f(x + 6)},${f(hy - 7)} ${f(x + 7.4)},${f(hy - 0.5)}Q${f(x + 3)},${f(hy - 4)} ${f(x)},${f(hy - 3.2)}Q${f(x - 3)},${f(hy - 4)} ${f(x - 7.4)},${f(hy - 0.5)}Z" fill="${hair}"/>`;
  s += `<ellipse cx="${f(x - 2.6)}" cy="${f(hy + 0.8)}" rx="1" ry="1.4" fill="${ELF.eye}"/><ellipse cx="${f(x + 2.6)}" cy="${f(hy + 0.8)}" rx="1" ry="1.4" fill="${ELF.eye}"/>`;
  s += `<ellipse cx="${f(x - 4.4)}" cy="${f(hy + 3)}" rx="1.4" ry=".8" fill="${ELF.cheek}"/><ellipse cx="${f(x + 4.4)}" cy="${f(hy + 3)}" rx="1.4" ry=".8" fill="${ELF.cheek}"/>`;
  // 고깔 모자: 끝이 옆으로 휘어 늘어짐 + 흰 털 테두리 + 방울
  s += `<path d="M${f(x - 7.6)},${f(hy - 4.5)}Q${f(x - 4)},${f(hy - 20)} ${f(x - 12)},${f(hy - 21)}Q${f(x + 2)},${f(hy - 19)} ${f(x + 7.6)},${f(hy - 4.5)}Z" fill="${ELF.hat}"/>`;
  s += `<rect x="${f(x - 8.4)}" y="${f(hy - 6.4)}" width="16.8" height="3.6" rx="1.8" fill="${ELF.white}"/><circle cx="${f(x - 12.3)}" cy="${f(hy - 21)}" r="2.2" fill="${ELF.white}"/>`;
  return s;
}

/** Lv3 지붕 처마에 걸터앉은 엘프 한 쌍 (오른쪽 처마 P2→P3 위, 여자 왼쪽·남자 오른쪽이 손 흔듦) */
function elfPair(): string {
  // 굴뚝(x 160~175)과 겹치지 않게 처마 앞쪽에
  const a = lerp(G.P2, G.P3, 0.2), b = lerp(G.P2, G.P3, 0.5);
  return elf([a[0], a[1] - 1], "#8a5a3c", true, false) + elf([b[0], b[1] - 1], "#4a3427", false, true);
}

/** 2차 곡선(처진 줄) 위의 점: a에서 b로, 가운데가 c 쪽으로 당겨짐 */
const quad = (a: Pt, c: Pt, b: Pt, t: number): Pt => lerp(lerp(a, c, t), lerp(c, b, t), t);
/** 가로등 사이 전등줄(BulbString)과 같은 알록달록 전구 색 */
const BULB_COLORS = ["#e8504a", "#ffd45c", "#4fb477", "#6c9be8", "#e8a0a0", "#f0cf8a", "#a9b8e8", "#f5f2ec"];
/** Lv1 대문 앞 나무 마루: 판자 바닥 + 앞면 전체 계단 한 칸 + 양옆 낮은 난간(가랜드·리본). 앞쪽은 열려 있음 */
function deck(): string {
  // 집 앞면 아래(44~116, y 178)에서 그림 아래쪽으로 뻗은 바닥
  const back: Pt[] = [[36, 177], [124, 177]];
  const front: Pt[] = [[24, 199], [112, 199]];
  let s = `<polygon points="${pts([back[0], back[1], front[1], front[0]])}" fill="#a5744a"/>`;
  for (let i = 1; i < 6; i++) {
    const a = lerp(back[0], front[0], i / 6);
    const b = lerp(back[1], front[1], i / 6);
    s += `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="#7a4f2c" stroke-width=".8"/>`;
  }
  // 앞 계단 + 마루 옆면
  s += `<polygon points="${pts([front[0], front[1], [112, 203], [24, 203]])}" fill="#6b4428"/>`;
  s += `<polygon points="${pts([[20, 203], [114, 203], [114, 208], [20, 208]])}" fill="#94643c"/><rect x="20" y="208" width="94" height="3" fill="#5e3b22"/>`;
  // 양옆 난간 (뒤 → 앞)
  for (const [b0, f0] of [[back[0], front[0]], [back[1], front[1]]] as [Pt, Pt][]) {
    s += `<g stroke="#5e3b22" stroke-width="2.2"><line x1="${b0[0]}" y1="${b0[1]}" x2="${b0[0]}" y2="${b0[1] - 15}"/><line x1="${f0[0]}" y1="${f0[1]}" x2="${f0[0]}" y2="${f0[1] - 15}"/></g>`;
    s += `<line x1="${b0[0]}" y1="${b0[1] - 15}" x2="${f0[0]}" y2="${f0[1] - 15}" stroke="#5e3b22" stroke-width="2.4"/><line x1="${b0[0]}" y1="${b0[1] - 16.5}" x2="${f0[0]}" y2="${f0[1] - 16.5}" stroke="#fbfdff" stroke-width="1.4"/>`;
    s += `<path d="M${b0[0]},${b0[1] - 13}Q${(b0[0] + f0[0]) / 2},${(b0[1] + f0[1]) / 2 - 8} ${f0[0]},${f0[1] - 13}" stroke="#2c6a43" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    s += `<circle cx="${f0[0]}" cy="${f0[1] - 13}" r="2.2" fill="#cf2236"/>`;
  }
  return s;
}

/** Lv2 처진 전선 + 알록달록 전구: 앞 박공 두 변과 오른쪽 처마 */
function partyLights(): string {
  const { Le, P1, P2, e1, e2 } = G;
  const edges: [Pt, Pt, number][] = [[Le, P1, 3], [P1, P2, 3], [e1, e2, 5]];
  let wire = "";
  let dots = "";
  let k = 0;
  for (const [a, b, spans] of edges) {
    for (let i = 0; i < spans; i++) {
      const p = lerp(a, b, i / spans);
      const q = lerp(a, b, (i + 1) / spans);
      const c: Pt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 9];
      const p2: Pt = [p[0], p[1] + 4];
      const q2: Pt = [q[0], q[1] + 4];
      wire += `M${f(p2[0])},${f(p2[1])}Q${f(c[0])},${f(c[1])} ${f(q2[0])},${f(q2[1])}`;
      for (const t of [0.25, 0.75]) {
        const [x, y] = quad(p2, c, q2, t);
        dots += `<rect x="${f(x - 1.3)}" y="${f(y)}" width="2.6" height="2.6" fill="#2a2a2a"/><ellipse cx="${f(x)}" cy="${f(y + 6.2)}" rx="3.6" ry="4.6" fill="${BULB_COLORS[k++ % BULB_COLORS.length]}"/>`;
      }
    }
  }
  return `<path d="${wire}" fill="none" stroke="#1f2420" stroke-width=".9"/>${dots}`;
}

/** 오각 별 (c: 가운데, R: 바깥 반지름) */
function star5(c: Pt, R: number, fill: string, stroke: string): string {
  const p: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? R * 0.42 : R;
    p.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]);
  }
  return `<polygon points="${pts(p)}" fill="${fill}" stroke="${stroke}" stroke-width=".8" stroke-linejoin="round"/>`;
}

/** Lv5 금빛 오각 별: 진한 테두리 별 위에 금색 별, 가운데는 밝게 (빛줄기는 별 윤곽을 흐려서 두지 않음) */
function starLantern(c: Pt, R: number): string {
  return star5(c, R * 1.12, "#b8650c", "none") + star5(c, R, "#ffd24a", "#c98f12") + star5([c[0], c[1] + R * 0.05], R * 0.45, "#fff3b8", "none");
}

/** 단계 그림 전체 (앞 단계 꾸밈이 쌓임) */
function houseSvg(lv: number): string {
  // 연기 → 벽 → 지붕 → 마루 → 지붕 꾸밈 순서로 그려 앞뒤가 맞게 겹칩니다
  const tall = lv >= 4;
  // 2층집은 지붕과 지붕에 붙은 것(연기·전구·엘프·별)을 한 층 위로 올립니다 (3D와 같음)
  const lifted = (inner: string) => (tall ? `<g transform="translate(0 ${-UPPER})">${inner}</g>` : inner);
  let s = lifted(smoke()) + walls(lv >= 1, tall) + lifted(roof());
  if (lv >= 1) s += deck();
  let top = "";
  if (lv >= 2) top += partyLights();
  if (lv >= 3) top += elfPair();
  if (lv >= 5) top += starLantern([G.P1[0], G.P1[1] - 18], 17);
  s += lifted(top);
  // 2층집은 키가 커서 그림 틀 안에 들어오게 바닥을 기준으로 조금 줄입니다
  return tall ? `<g transform="translate(118 208) scale(.88) translate(-118 -208)">${s}</g>` : s;
}

export function HouseLevelPicture({ level, className, label }: HouseLevelPictureProps) {
  const lv = Math.max(0, Math.min(5, Math.floor(level)));
  const markup = useMemo(() => houseSvg(lv), [lv]);
  // 단계 숫자로만 만든 고정 그림이라 안전하게 그대로 넣습니다 (바깥에서 들어온 글자 없음)
  return <svg viewBox="-48 4 276 216" className={className} role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: markup }} />;
}
