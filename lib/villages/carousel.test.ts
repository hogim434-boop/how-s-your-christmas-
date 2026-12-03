import { describe, expect, it } from "vitest";
import { slideIndexFromScroll } from "./carousel";

describe("slideIndexFromScroll", () => {
  it("맨 앞이면 0번 카드", () => {
    expect(slideIndexFromScroll(0, 300, 4)).toBe(0);
  });

  it("반 장 넘게 넘기면 다음 카드, 덜 넘기면 그대로", () => {
    expect(slideIndexFromScroll(140, 300, 4)).toBe(0);
    expect(slideIndexFromScroll(160, 300, 4)).toBe(1);
    expect(slideIndexFromScroll(600, 300, 4)).toBe(2);
  });

  it("끝을 넘어가거나 음수여도 0 ~ 마지막 번호 안에 머문다", () => {
    expect(slideIndexFromScroll(5000, 300, 4)).toBe(3);
    expect(slideIndexFromScroll(-40, 300, 4)).toBe(0);
  });

  it("카드가 없거나 너비를 모르면 0", () => {
    expect(slideIndexFromScroll(300, 300, 0)).toBe(0);
    expect(slideIndexFromScroll(300, 0, 4)).toBe(0);
    expect(slideIndexFromScroll(Number.NaN, 300, 4)).toBe(0);
  });
});
