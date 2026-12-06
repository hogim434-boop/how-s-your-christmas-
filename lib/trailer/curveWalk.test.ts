// 곡선 걷기 계산(curveWalk.ts)과 곡선 카메라(camera.ts의 catmullRom)를 확인합니다.

import { describe, expect, it } from "vitest";
import { catmullRom, glide } from "./camera";
import { buildCurvePath, pointAt, walkProgress } from "./curveWalk";

describe("catmullRom", () => {
  it("처음·끝 점과 가운데 경유지를 정확히 지나갑니다", () => {
    const pts = [[0, 0], [2, 1], [4, 0]];
    expect(catmullRom(pts, 0)).toEqual([0, 0]);
    expect(catmullRom(pts, 0.5)).toEqual([2, 1]);
    expect(catmullRom(pts, 1)).toEqual([4, 0]);
  });
});

describe("glide", () => {
  it("0에서 1까지 거꾸로 가지 않고, 끝에서도 속도가 0이 아닙니다", () => {
    let prev = -1;
    for (let i = 0; i <= 100; i++) {
      const v = glide(i / 100, 0, 1);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    expect(glide(1, 0, 1) - glide(0.99, 0, 1)).toBeGreaterThan(0.002);
  });
});

describe("walkProgress", () => {
  it("0에서 시작해 1에서 끝나고, 늘 앞으로만 갑니다", () => {
    expect(walkProgress(0)).toBeCloseTo(0);
    expect(walkProgress(1)).toBeCloseTo(1);
    expect(walkProgress(0.5)).toBeCloseTo(0.5);
    let prev = 0;
    for (let i = 1; i <= 100; i++) {
      const v = walkProgress(i / 100);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
  it("출발·도착 순간의 속도는 거의 0입니다 (뚝 멈추지 않음)", () => {
    expect(walkProgress(0.001) / 0.001).toBeLessThan(0.05);
    expect((1 - walkProgress(0.999)) / 0.001).toBeLessThan(0.05);
  });
});

describe("pointAt", () => {
  it("거리 기준으로 고르게 움직이고, 방향은 걷는 쪽을 봅니다", () => {
    const path = buildCurvePath([{ x: 0, z: 0 }, { x: 0, z: 10 }]);
    expect(path.length).toBeCloseTo(10, 1);
    const mid = pointAt(path, 0.5);
    expect(mid.z).toBeCloseTo(5, 1);
    // +z 쪽으로 걸으면 방향은 0
    expect(mid.heading).toBeCloseTo(0, 3);
  });
});
