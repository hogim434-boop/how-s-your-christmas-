import { describe, expect, it } from "vitest";
import {
  BASE_DEFAULTS,
  BASE_KEYS,
  DEFAULT_PARTS,
  HAIR_COLORS,
  HAIR_SHAPES,
  NONE,
  PART_COLORS,
  PART_KEYS,
  PART_SHAPES,
  colorField,
  colorHex,
  hairColorOf,
  hairOf,
  parseCharacterParts,
  partsFromSeed,
} from "./parts";

describe("꾸미기 목록", () => {
  it("부위는 5가지, 색은 10가지, 캐릭터는 여자·남자", () => {
    expect(PART_KEYS).toEqual(["top", "bottom", "gloves", "scarf", "shoes"]);
    expect(PART_COLORS).toHaveLength(10);
    expect(BASE_KEYS).toEqual(["girl", "boy"]);
  });
  it("안 할 수 있는 부위는 장갑·목도리뿐이다", () => {
    for (const part of PART_KEYS) {
      expect(PART_SHAPES[part].includes(NONE)).toBe(part === "gloves" || part === "scarf");
    }
  });
  it("캐릭터별 기본 옷은 모두 올바른 값이다", () => {
    for (const base of BASE_KEYS) {
      expect(parseCharacterParts(BASE_DEFAULTS[base])).toEqual(BASE_DEFAULTS[base]);
      expect(BASE_DEFAULTS[base].base).toBe(base);
    }
  });
  it("색 이름으로 색 값을 찾고, 모르는 이름이면 첫 번째 색", () => {
    expect(colorHex("navy")).toBe("#2f3f6b");
    expect(colorHex("없는 색")).toBe(PART_COLORS[0].hex);
  });
});

describe("parseCharacterParts (저장값 확인)", () => {
  it("없거나 깨진 값이면 기본 모양", () => {
    expect(parseCharacterParts(null)).toEqual(DEFAULT_PARTS);
    expect(parseCharacterParts("x")).toEqual(DEFAULT_PARTS);
    expect(parseCharacterParts({ ...DEFAULT_PARTS, top: "없는 모양" })).toEqual(DEFAULT_PARTS);
    expect(parseCharacterParts({ ...DEFAULT_PARTS, topColor: "없는 색" })).toEqual(DEFAULT_PARTS);
    expect(parseCharacterParts({ ...DEFAULT_PARTS, base: "robot" })).toEqual(DEFAULT_PARTS);
  });
  it("올바른 값이면 그대로 쓴다", () => {
    const saved = { ...BASE_DEFAULTS.boy, top: "santa", topColor: "green", scarf: "muffler", shoes: "boots" };
    expect(parseCharacterParts(saved)).toEqual(saved);
  });
  it("모르는 칸은 버린다", () => {
    expect(parseCharacterParts({ ...DEFAULT_PARTS, hat: "hat_1" })).toEqual(DEFAULT_PARTS);
  });
  it("예전 방식 값(캐릭터·색 칸 없음)은 기본 모양", () => {
    const old = { top: "top_2", bottom: "bottom_1", gloves: "none", scarf: "none", shoes: "shoes_1" };
    expect(parseCharacterParts(old)).toEqual(DEFAULT_PARTS);
  });
});

describe("머리 고르기 (12.2)", () => {
  it("여자는 물결 머리·똥머리·단발, 남자는 짧은 머리 하나. 맨 앞이 기본 머리", () => {
    expect(HAIR_SHAPES.girl).toEqual(["wavy", "wavy_bun", "wavy_bob"]);
    expect(HAIR_SHAPES.boy).toEqual(["spiky"]);
    expect(BASE_DEFAULTS.girl.hair).toBe("wavy");
    expect(BASE_DEFAULTS.boy.hair).toBe("spiky");
  });
  it("고른 머리를 그대로 저장하고 읽는다", () => {
    const saved = { ...BASE_DEFAULTS.girl, hair: "wavy_bun", top: "santa" };
    expect(parseCharacterParts(saved)).toEqual(saved);
  });
  it("머리 칸이 없는 예전 값은 옷은 그대로, 머리만 기본 머리", () => {
    const old: Record<string, string> = { ...BASE_DEFAULTS.girl, top: "hoodie" };
    delete old.hair;
    expect(parseCharacterParts(old)).toEqual({ ...old, hair: "wavy" });
  });
  it("그 캐릭터에 없는 머리면 기본 머리 (남자인데 똥머리 → 짧은 머리)", () => {
    expect(hairOf({ base: "boy", hair: "wavy_bun" })).toBe("spiky");
    expect(parseCharacterParts({ ...BASE_DEFAULTS.boy, hair: "wavy_bob" }).hair).toBe("spiky");
    expect(hairOf({ base: "girl", hair: "없는 머리" })).toBe("wavy");
  });
});

describe("머리 색 (12.2)", () => {
  it("머리 색은 10가지, 기본은 여자 갈색·남자 진갈색", () => {
    expect(HAIR_COLORS).toHaveLength(10);
    expect(BASE_DEFAULTS.girl.hairColor).toBe("brown");
    expect(BASE_DEFAULTS.boy.hairColor).toBe("chocolate");
  });
  it("옷 색과 이름이 같으면 색 값도 같다", () => {
    for (const hair of HAIR_COLORS) {
      const cloth = PART_COLORS.find((c) => c.key === hair.key);
      if (cloth) expect(hair.hex).toBe(cloth.hex);
    }
  });
  it("고른 머리 색을 그대로 저장하고 읽는다", () => {
    const saved = { ...BASE_DEFAULTS.boy, hairColor: "blonde" };
    expect(parseCharacterParts(saved)).toEqual(saved);
  });
  it("머리 색 칸이 없거나 모르는 색이면 그 캐릭터의 기본 머리 색 (옷은 그대로)", () => {
    const old: Record<string, string> = { ...BASE_DEFAULTS.boy, top: "santa" };
    delete old.hairColor;
    expect(parseCharacterParts(old)).toEqual({ ...old, hairColor: "chocolate" });
    expect(hairColorOf({ base: "girl", hairColor: "green" })).toBe("brown");
  });
});

describe("partsFromSeed (가짜 주민 옷)", () => {
  it("같은 글자면 같은 옷, 늘 올바른 값", () => {
    for (const seed of ["ghost-1", "ghost-2", "abc"]) {
      const parts = partsFromSeed(seed);
      expect(partsFromSeed(seed)).toEqual(parts);
      expect(parseCharacterParts(parts)).toEqual(parts);
      expect(parts[colorField("top")]).toBeTruthy();
    }
  });
  it("글자가 다르면 대체로 다른 옷", () => {
    const looks = new Set(Array.from({ length: 12 }, (_, i) => JSON.stringify(partsFromSeed(`ghost-${i}`))));
    expect(looks.size).toBeGreaterThan(8);
  });
});

describe("펫 (12.10)", () => {
  it("목록에 있는 펫은 그대로 읽습니다", () => {
    expect(parseCharacterParts({ ...DEFAULT_PARTS, pet: "penguin" }).pet).toBe("penguin");
  });
  it("목록에 없는 펫은 옷은 그대로 두고 펫만 뺍니다", () => {
    const parsed = parseCharacterParts({ ...DEFAULT_PARTS, top: "santa", pet: "dragon" });
    expect(parsed.pet).toBeUndefined();
    expect(parsed.top).toBe("santa");
  });
  it("펫 칸이 없으면 펫 없음", () => {
    expect(parseCharacterParts(DEFAULT_PARTS).pet).toBeUndefined();
  });
});
