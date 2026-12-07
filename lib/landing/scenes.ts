// 첫 화면 배경 영상(public/landing/village.mp4)의 장면 시간표입니다. (12.8)
//
// 💡 왜 필요한가요?
//    광고로 온 사람은 화면을 보고 2.5초 안에 누를지 정합니다. 그래서 "이게 뭔지"를 영상 장면에 맞춘
//    짧은 한 줄로 알려 줍니다(오락실 게임의 데모 화면처럼). 화면에는 늘 한 줄만 보입니다.
//
// 영상 = 학생회 트레일러의 자막 없는 판(school-story_15s_60fps)의 3.5~11.9초 + 0~3.5초.
//        12.8: 편지를 우체통에 넣는 장면이 1초쯤 나오도록 시작점을 3.5초로 옮겼습니다 (반복 재생이라 끝이 처음과 이어집니다)
// 영상을 다시 만들면 아래 시각도 함께 고쳐야 합니다.

/** 영상 속 트리 꼭대기 큰 별이 뜨는 시각(초). 이 순간마다 화면 위 로고가 한 번 빛납니다 (원본 8.8초 − 3.5초) */
export const STAR_AT = 5.3;

/**
 * 장면마다 보여 줄 한 줄 (i18n 문구 landingScenes의 몇 번째인지)
 *  - from: 이 장면이 시작하는 영상 시각(초)
 */
export const SCENES = [
  { from: 0, line: 0 }, // 우체통 앞에서 편지를 넣음 → 「友達のポストに手紙を入れると」
  { from: 2.8, line: 1 }, // 트리에 장식이 하나씩 달림 → 「手紙1通で飾りが1つ」
  { from: 5.3, line: 2 }, // 큰 별·불꽃 → 「手紙は12/25に一斉に開く」
  { from: 8.4, line: 3 }, // 광장·걷는 주민 → 「友達と作る、クリスマスの村」
] as const;

/** 영상이 아직 재생되지 않을 때(받는 중·재생이 막힘) 보여 줄 한 줄: 서비스를 한마디로 설명하는 줄 */
export const IDLE_LINE = 3;

/** 영상 재생 시각(초) → 보여 줄 한 줄 번호 */
export function lineAt(time: number): number {
  let line: number = SCENES[0].line;
  for (const scene of SCENES) if (time >= scene.from) line = scene.line;
  return line;
}
