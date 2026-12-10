import { describe, expect, it } from "vitest";
import { DRESS_TABS, finalizeParts, pickBase, pickColor, pickShape, tabView } from "./dressState";
import { BASE_DEFAULTS, HAIR_COLORS, HAIR_SHAPES, NONE, PART_COLORS, PART_SHAPES } from "./parts";

const girl = BASE_DEFAULTS.girl;

describe("꾸미기 탭 규칙", () => {
  it("탭은 머리가 맨 앞이고 부위 5가지가 뒤따른다", () => {
    expect(DRESS_TABS).toEqual(["hair", "top", "bottom", "gloves", "scarf", "shoes"]);
  });

  it("머리 탭은 그 캐릭터의 머리 모양과 머리용 색을 보여 준다", () => {
    const view = tabView(girl, "hair");
    expect(view.shapes).toEqual(HAIR_SHAPES.girl);
    expect(view.colors).toBe(HAIR_COLORS);
    expect(view.noColor).toBe(false);
    expect(tabView(pickBase(girl, "boy"), "hair").shapes).toEqual(HAIR_SHAPES.boy);
  });

  it("부위 탭은 그 부위의 모양과 옷 색을 보여 준다", () => {
    const view = tabView(girl, "top");
    expect(view.shapes).toEqual(PART_SHAPES.top);
    expect(view.colors).toBe(PART_COLORS);
    expect(view.shape).toBe(girl.top);
    expect(view.color).toBe(girl.topColor);
  });

  it("「없음」을 고른 부위는 색을 고를 수 없다", () => {
    expect(tabView(pickShape(girl, "gloves", NONE), "gloves").noColor).toBe(true);
    expect(tabView(pickShape(girl, "gloves", "mitten"), "gloves").noColor).toBe(false);
  });

  it("모양·색을 고르면 그 칸만 바뀐다", () => {
    const next = pickColor(pickShape(girl, "top", "puffer"), "top", "green");
    expect(next).toEqual({ ...girl, top: "puffer", topColor: "green" });
    expect(pickShape(girl, "hair", "wavy_bob").hair).toBe("wavy_bob");
    expect(pickColor(girl, "hair", "silver").hairColor).toBe("silver");
  });

  it("캐릭터를 바꿔도 고른 머리를 기억하고, 저장할 때는 보이는 머리로 맞춘다", () => {
    const bob = pickShape(girl, "hair", "wavy_bob");
    const boy = pickBase(bob, "boy");
    expect(boy.hair).toBe("wavy_bob");
    expect(finalizeParts(boy).hair).toBe(HAIR_SHAPES.boy[0]);
    expect(pickBase(boy, "girl").hair).toBe("wavy_bob");
  });
});
