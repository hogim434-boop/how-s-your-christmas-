// 홍보 영상 촬영 모드의 카메라 계산 도구입니다. (docs/marketing/intro-reel-prompt.md)
// 앱의 평소 화면에서는 쓰지 않습니다.
//
// 카메라 자세(CamPose) = 카메라가 있는 자리(pos) + 바라보는 점(look) + 시야각(fov, 작을수록 확대)

export type Vec3 = readonly [number, number, number];
export type CamPose = { pos: Vec3; look: Vec3; fov: number };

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

/** 열쇠 자세(키프레임) 목록 사이를 시간에 따라 이어 줍니다. 각 구간은 ease로 부드럽게 */
export function keyframes(t: number, keys: readonly { t: number; pose: CamPose }[], ease = easeInOut): CamPose {
  if (t <= keys[0].t) return keys[0].pose;
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i].t) {
      const a = keys[i - 1];
      const b = keys[i];
      return mixPose(a.pose, b.pose, ease(clamp01((t - a.t) / (b.t - a.t))));
    }
  }
  return keys[keys.length - 1].pose;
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
