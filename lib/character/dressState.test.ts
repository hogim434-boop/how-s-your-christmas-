import { describe, expect, it } from "vitest";
import { DRESS_TABS, dressTabs, finalizeParts, isLockedShape, pickBase, pickColor, pickShape, tabView } from "./dressState";
import { PET_KEYS } from "./pets";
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

  it("펫 탭은 마을 꾸미기에서만 맨 앞에 붙는다", () => {
    expect(dressTabs(false)).toEqual(DRESS_TABS);
    expect(dressTabs(true)).toEqual(["pet", ...DRESS_TABS]);
  });

  it("펫 탭은 없음 + 펫 5종이고 색은 고를 수 없다", () => {
    const view = tabView(girl, "pet");
    expect(view.shapes).toEqual([NONE, ...PET_KEYS]);
    expect(view.shape).toBe(NONE);
    expect(view.noColor).toBe(true);
    expect(tabView({ ...girl, pet: "dog" }, "pet").shape).toBe("dog");
  });

  it("강아지는 고를 수 있고, 없음을 고르면 펫이 빠진다", () => {
    const withDog = pickShape(girl, "pet", "dog");
    expect(withDog.pet).toBe("dog");
    expect("pet" in pickShape(withDog, "pet", NONE)).toBe(false);
  });

  it("Coming soon 펫(고양이 등)은 골라도 바뀌지 않는다", () => {
    expect(isLockedShape("pet", "dog")).toBe(false);
    expect(isLockedShape("pet", "cat")).toBe(true);
    expect(isLockedShape("top", "cat")).toBe(false);
    const withDog = pickShape(girl, "pet", "dog");
    expect(pickShape(withDog, "pet", "cat")).toBe(withDog);
  });
});
