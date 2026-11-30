// 주민이 직접 다는 장식이 "무거워지지 않았는지" 지키는 테스트입니다. (11.30)
// 장식 모양을 고치다가 삼각형이 크게 늘거나, 색마다 모양을 따로 만들게 되면 이 테스트가 빨간불로 알려 줍니다.
//
// 💡 삼각형 수란? 3D 모양은 작은 삼각형을 이어 붙여 만듭니다. 삼각형이 많을수록 휴대폰이 그릴 일이 늘어납니다.

import { describe, expect, it } from "vitest";
import {
  STAGED_KINDS,
  STAGE_OPTIONS,
  stagedGeometry,
  stagedKey,
  type OrnamentStage,
  type StageChoices,
  type StagedKind,
} from "@/components/village/upgradedOrnaments";

/** 장식 하나가 넘으면 안 되는 삼각형 수 */
const MAX_TRIANGLES = 7000;
/** 완성(4단계) 장식의 평균이 넘으면 안 되는 삼각형 수. 트리 전체 40개 × 이 값 = 약 13만 개 */
const MAX_AVERAGE_FINISHED = 3200;
/** 색을 빼고 셌을 때 서로 다른 모양이 넘으면 안 되는 개수 (모양 하나마다 메모리를 씁니다) */
const MAX_SHAPES = 90;

const STAGES: OrnamentStage[] = [1, 2, 3, 4];

/** 한 종류에서 고를 수 있는 모든 선택 조합 */
function allChoices(kind: StagedKind): StageChoices[] {
  const [second, third, fourth] = STAGE_OPTIONS[kind];
  return second.flatMap((_, a) => third.flatMap((_, b) => fourth.map((_, c): StageChoices => [a, b, c])));
}

const triangles = (kind: StagedKind, stage: OrnamentStage, choices: StageChoices) =>
  stagedGeometry(kind, stage, choices).getAttribute("position").count / 3;

describe("주민 장식의 무게", () => {
  it("어떤 장식도 삼각형 한도를 넘지 않는다", () => {
    for (const kind of STAGED_KINDS) {
      for (const stage of STAGES) {
        for (const choices of allChoices(kind)) {
          expect(triangles(kind, stage, choices), `${kind} ${stage}단계 ${choices.join("")}`).toBeLessThanOrEqual(MAX_TRIANGLES);
        }
      }
    }
  });

  it("완성(4단계) 장식의 평균 삼각형 수가 한도 안이다", () => {
    const counts = STAGED_KINDS.flatMap((kind) => allChoices(kind).map((choices) => triangles(kind, 4, choices)));
    const average = counts.reduce((sum, n) => sum + n, 0) / counts.length;
    expect(average).toBeLessThanOrEqual(MAX_AVERAGE_FINISHED);
  });

  it("서로 다른 모양의 수가 한도 안이다 (색은 모양을 늘리지 않는다)", () => {
    const keys = new Set<string>();
    for (const kind of STAGED_KINDS) {
      for (const stage of STAGES) {
        for (const choices of allChoices(kind)) keys.add(stagedKey(kind, stage, choices));
      }
    }
    expect(keys.size).toBeLessThanOrEqual(MAX_SHAPES);
  });

  it("모든 종류의 모든 단계에 주민이 고른 색이 입혀지는 부분이 있다", () => {
    for (const kind of STAGED_KINDS) {
      for (const stage of STAGES) {
        for (const choices of allChoices(kind)) {
          const tint = stagedGeometry(kind, stage, choices).getAttribute("tint");
          expect(Array.from(tint.array).some((value) => value > 0), `${kind} ${stage}단계 ${choices.join("")}`).toBe(true);
        }
      }
    }
  });
});
