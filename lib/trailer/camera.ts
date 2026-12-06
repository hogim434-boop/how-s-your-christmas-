// 홍보 영상 촬영 모드의 카메라 계산 도구입니다. (docs/marketing/intro-reel-prompt.md)
// 앱의 평소 화면에서는 쓰지 않습니다.
//
// 카메라 자세(CamPose) = 카메라가 있는 자리(pos) + 바라보는 점(look) + 시야각(fov, 작을수록 확대)

export type Vec3 = readonly [number, number, number];
/**
 * 카메라 자세. near(선택)는 "이보다 가까운 것은 그리지 않는 거리"(칸)입니다.
 * 카메라를 대왕 트리 가지 속에 둘 때 렌즈 바로 앞의 가지만 빼고 찍으려고 씁니다 (없으면 평소 값)
 */
export type CamPose = { pos: Vec3; look: Vec3; fov: number; near?: number };

/** 카메라를 정할 때 알 수 있는 것들 */
export type CamContext = {
  /** 클립이 시작된 뒤 흐른 시간(초) */
  t: number;
  /** 내 캐릭터의 자리와 바라보는 방향(라디안). 캐릭터가 없으면 null */
  player: { x: number; y: number; z: number; rot: number } | null;
  /** 날아가는 편지의 자리 (C27). 없으면 null */
  letter: Vec3 | null;
};

// ── 부드럽게 움직이는 곡선(이징) ──
/** 천천히 출발해 천천히 멈춤 */
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
/** 빠르게 출발해 천천히 멈춤 */
export const easeOut = (x: number) => 1 - (1 - x) ** 3;
/** 일정한 속도 */
export const linear = (x: number) => x;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mixVec = (a: Vec3, b: Vec3, k: number): Vec3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/** 두 자세 사이 (k = 0이면 a, 1이면 b) */
export function mixPose(a: CamPose, b: CamPose, k: number): CamPose {
  return { pos: mixVec(a.pos, b.pos, k), look: mixVec(a.look, b.look, k), fov: mix(a.fov, b.fov, k) };
}

/** 0~1 구간을 시간 [from, to] 안에서 부드럽게 (그 밖은 0 또는 1) */
export const phase = (t: number, from: number, to: number, ease = easeInOut) => ease(clamp01((t - from) / (to - from)));

/**
 * 트리 둘레를 도는 자리. angle은 라디안(0 = 정면 +z, 양수 = 오른쪽으로 돌아감)
 * @param radius 트리 가운데에서의 거리
 */
export function around(angle: number, radius: number, y: number): Vec3 {
  return [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
}

/**
 * 캐릭터 기준 자리: 앞(+), 옆(+ = 캐릭터의 오른쪽), 위
 * 캐릭터가 바라보는 방향은 (sin rot, cos rot)입니다.
 */
export function fromPlayer(p: NonNullable<CamContext["player"]>, forward: number, side: number, up: number): Vec3 {
  const fx = Math.sin(p.rot);
  const fz = Math.cos(p.rot);
  // 오른쪽 = 앞 방향을 시계 방향으로 90도
  const rx = -fz;
  const rz = fx;
  return [p.x + fx * forward + rx * side, p.y + up, p.z + fz * forward + rz * side];
}

export const deg = (d: number) => (d * Math.PI) / 180;

// ── 곡선으로 부드럽게 움직이기 (학생회 스토리 트레일러, docs/marketing/school-story-prompt.md) ──
// 💡 mixPose는 두 점 사이를 "직선"으로 갑니다. 여러 점을 이으면 점마다 방향이 꺾여서 뚝뚝 끊겨 보여요.
//    아래 도구는 여러 점을 "지나는 곡선"(캣멀-롬 곡선)을 그려서, 방향이 꺾이지 않고 둥글게 이어지게 합니다.

/** 사인 곡선 이징: 천천히 출발해 천천히 멈춤 (easeInOut보다 부드러움) */
export const easeInOutSine = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2;

/**
 * 시간 곡선 [from, to] → 0~1. 일정한 속도(선형)와 사인 이징을 섞습니다.
 * 💡 끝에서도 속도가 0이 되지 않아(soft가 1보다 작으면), 다음 장면으로 넘어가는 전환 구간에서도 카메라가 계속 흐릅니다.
 * @param soft 0 = 일정한 속도, 1 = 완전히 멈췄다 출발 (기본 0.6)
 */
export function glide(t: number, from: number, to: number, soft = 0.6): number {
  const x = clamp01((t - from) / (to - from));
  return mix(x, easeInOutSine(x), soft);
}

/** 한 축의 캣멀-롬 곡선 (p1 → p2 구간, s = 0~1) */
function catmull1(p0: number, p1: number, p2: number, p3: number, s: number): number {
  const s2 = s * s;
  const s3 = s2 * s;
  return 0.5 * (2 * p1 + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s2 + (-p0 + 3 * p1 - 3 * p2 + p3) * s3);
}

/**
 * 여러 점을 차례로 "지나가는" 매끄러운 곡선 위의 자리. k = 0이면 첫 점, 1이면 마지막 점.
 * 구간마다 같은 시간을 씁니다 (점 사이 거리를 비슷하게 두면 속도도 고르게 됩니다)
 */
export function catmullRom(points: readonly number[][], k: number): number[] {
  const n = points.length;
  if (n === 1) return [...points[0]];
  const x = clamp01(k) * (n - 1);
  const i = Math.min(n - 2, Math.floor(x));
  const s = x - i;
  // 양 끝은 바깥으로 한 점을 더 늘린 것처럼 계산해, 처음·끝에서도 곡선이 자연스럽게 시작·끝납니다
  const p0 = points[i - 1] ?? points[i].map((v, a) => 2 * v - points[i + 1][a]);
  const p1 = points[i];
  const p2 = points[i + 1];
  const p3 = points[i + 2] ?? p2.map((v, a) => 2 * v - p1[a]);
  return p1.map((_, a) => catmull1(p0[a], p1[a], p2[a], p3[a], s));
}

/** 여러 카메라 자세를 곡선으로 이은 자세 (자리·바라보는 점·시야각 모두) */
export function curvePose(keys: readonly CamPose[], k: number): CamPose {
  const pos = catmullRom(keys.map((p) => [...p.pos]), k);
  const look = catmullRom(keys.map((p) => [...p.look]), k);
  const fov = catmullRom(keys.map((p) => [p.fov]), k)[0];
  return { pos: [pos[0], pos[1], pos[2]], look: [look[0], look[1], look[2]], fov };
}
