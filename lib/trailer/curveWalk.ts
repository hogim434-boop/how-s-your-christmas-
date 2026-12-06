// 촬영 모드에서 내 캐릭터를 "곡선 길"로 부드럽게 걷게 하는 계산입니다. (학생회 스토리 트레일러)
// 평소 화면의 걷기(lib/village/walker.ts)는 쓰지 않습니다.
//
// 💡 평소 걷기와 무엇이 다른가요?
//    - 평소: 경유지를 직선으로 잇고(꺾은선), 처음부터 끝까지 같은 속도 → 출발·도착·모퉁이에서 "뚝" 끊겨 보임
//    - 여기: 경유지를 지나는 둥근 곡선 위를, 천천히 출발 → 일정하게 → 천천히 멈춤
// 💡 three.js를 쓰지 않는 순수 계산이라 화면 없이 자동 테스트로 확인할 수 있습니다.

import { catmullRom } from "./camera";

export type Point = { x: number; z: number };

/** 곡선을 잘게 나눈 점 개수 (많을수록 정확, 200이면 충분히 매끄러움) */
const SAMPLES = 200;

/** 미리 계산해 둔 곡선: 잘게 나눈 점들과, 처음부터 각 점까지의 거리 */
export type CurvePath = { pts: Point[]; dist: number[]; length: number };

/** 경유지를 지나는 곡선을 만들고, 거리를 재어 둡니다 (매 장면 다시 계산하지 않게) */
export function buildCurvePath(points: readonly Point[]): CurvePath {
  const raw = points.map((p) => [p.x, p.z]);
  const pts: Point[] = [];
  const dist: number[] = [];
  let length = 0;
  for (let i = 0; i <= SAMPLES; i++) {
    const [x, z] = catmullRom(raw, i / SAMPLES);
    if (i > 0) length += Math.hypot(x - pts[i - 1].x, z - pts[i - 1].z);
    pts.push({ x, z });
    dist.push(length);
  }
  return { pts, dist, length };
}

/**
 * 걸은 비율(0~1, 거리 기준) → 곡선 위의 자리와 몸 방향(라디안, Player의 rotation.y와 같은 기준)
 * 💡 "거리 기준"이라 점 사이 간격이 달라도 속도가 고르게 나옵니다.
 */
export function pointAt(path: CurvePath, u: number): { x: number; z: number; heading: number } {
  const target = Math.min(1, Math.max(0, u)) * path.length;
  // 이 거리가 들어 있는 칸을 찾습니다 (반씩 좁혀 찾기)
  let lo = 0;
  let hi = path.dist.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path.dist[mid] < target) lo = mid;
    else hi = mid;
  }
  const span = path.dist[hi] - path.dist[lo] || 1;
  const s = Math.min(1, Math.max(0, (target - path.dist[lo]) / span));
  const a = path.pts[lo];
  const b = path.pts[hi];
  return { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s, heading: Math.atan2(b.x - a.x, b.z - a.z) };
}

/**
 * 시간 비율(0~1) → 걸은 거리 비율(0~1).
 * 속도가 0에서 사인 곡선으로 부드럽게 올라가고(ramp 동안), 가운데는 일정하고, 끝에서 다시 부드럽게 0으로 내려갑니다.
 * @param ramp 출발·도착에 쓰는 시간 비율 (0~0.5, 기본 0.22)
 */
export function walkProgress(x: number, ramp = 0.22): number {
  const r = Math.min(0.5, Math.max(1e-3, ramp));
  const t = Math.min(1, Math.max(0, x));
  // 속도 곡선 아래 넓이 = 걸은 거리. 전체 넓이(1 - r)로 나눠 0~1로 맞춥니다
  const rise = (v: number) => v / 2 - (r / (2 * Math.PI)) * Math.sin((Math.PI * v) / r);
  const total = 1 - r;
  if (t < r) return rise(t) / total;
  if (t <= 1 - r) return (r / 2 + (t - r)) / total;
  return 1 - rise(1 - t) / total;
}
