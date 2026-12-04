// 트리 장식 목록 만들기의 테스트입니다. (Task 027)

import { describe, expect, it } from "vitest";
import { getMessages } from "@/i18n/messages";
import { ORNAMENT_COLORS, isOrnamentColor } from "./ornamentColors";
import { ORNAMENT_KINDS, PICK_COUNTS, isOrnamentKind } from "./ornamentKinds";
import { TREE_TOTAL, addedLevel, defaultDesign, sameDesigns, stageAt, toDesigns, treeOrnaments, visibleCount } from "./treeOrnaments";

describe("장식이 달리는 시점", () => {
  it("20·40·60%에 3분의 1씩 달리고 60%부터 40개다", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(visibleCount)).toEqual([0, 0, 13, 13, 26, 26, 40, 40, 40, 40, 40]);
  });

  it("50·80·100%에 2·3·4단계가 된다", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(stageAt)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4]);
    expect(treeOrnaments(8).every((o) => o.stage === 3)).toBe(true);
  });
});

describe("트리 장식 목록", () => {
  it("자리 번호가 작은 것부터 달리고 겹치지 않는다", () => {
    const list = treeOrnaments(4);
    expect(list.map((o) => o.slot)).toEqual([...Array(26).keys()]);
    expect(treeOrnaments(0)).toEqual([]);
    expect(treeOrnaments(10)).toHaveLength(TREE_TOTAL);
  });

  it("처음 디자인은 언제나 같고, 쓸 수 있는 종류·색이다", () => {
    for (let slot = 0; slot < TREE_TOTAL; slot++) {
      const design = defaultDesign(slot);
      expect(design).toEqual(defaultDesign(slot));
      expect(isOrnamentKind(design.kind)).toBe(true);
      expect(isOrnamentColor(design.color)).toBe(true);
    }
    // 여섯 종류가 모두 나온다
    expect(new Set(treeOrnaments(10).map((o) => o.kind)).size).toBe(ORNAMENT_KINDS.length);
  });

  it("주민이 바꾼 자리는 바꾼 디자인으로 보인다", () => {
    const list = treeOrnaments(10, { 3: { kind: "cookie", color: "black", picks: [1, 2, 0] } });
    expect(list[3]).toMatchObject({ slot: 3, kind: "cookie", color: "black", picks: [1, 2, 0], stage: 4 });
    expect(list[4]).toMatchObject(defaultDesign(4));
  });

  it("무늬 번호는 그 종류에서 고를 수 있는 범위 안이다", () => {
    for (const o of treeOrnaments(10)) o.picks.forEach((pick, i) => expect(pick).toBeLessThan(PICK_COUNTS[o.kind][i]));
  });

  it("처음 상태에서 서로 다른 모양은 종류마다 두 가지까지다 (그리기 횟수를 늘리지 않기 위해)", () => {
    const shapes = new Set(treeOrnaments(10).map((o) => `${o.kind}:${o.picks.join()}`));
    expect(shapes.size).toBeLessThanOrEqual(ORNAMENT_KINDS.length * 2);
  });
});

describe("데이터베이스의 줄 옮기기", () => {
  const picks = { pick2: 1, pick3: 0, pick4: 1 };

  it("모르는 종류·색, 범위를 벗어난 자리는 버린다", () => {
    expect(
      toDesigns([
        { slot: 0, kind: "bauble", color: "red", ...picks },
        { slot: 1, kind: "red_bauble", color: "red", ...picks },
        { slot: 2, kind: "bauble", color: "cream", ...picks },
        { slot: 40, kind: "bauble", color: "red", ...picks },
        { slot: 1.5, kind: "bauble", color: "red", ...picks },
      ]),
    ).toEqual({ 0: { kind: "bauble", color: "red", picks: [1, 0, 1] } });
  });

  it("범위를 벗어난 무늬 번호는 처음 무늬로 바꾼다", () => {
    // 쿠키의 3단계만 세 가지(0~2)이고 나머지는 두 가지(0~1)입니다
    expect(toDesigns([{ slot: 0, kind: "cookie", color: "red", pick2: 0, pick3: 2, pick4: 0 }])[0].picks).toEqual([0, 2, 0]);
    const fixed = toDesigns([{ slot: 0, kind: "bauble", color: "red", pick2: 0, pick3: 2, pick4: 9 }])[0];
    expect(fixed.picks[1]).toBe(defaultDesign(0).kind === "bauble" ? defaultDesign(0).picks[1] : fixed.picks[1]);
    fixed.picks.forEach((pick, i) => expect(pick).toBeLessThan(PICK_COUNTS.bauble[i]));
  });
});

describe("장식 문구", () => {
  it("종류 이름이 두 언어 모두 빠짐없이 있다", () => {
    for (const locale of ["ja", "ko"] as const) {
      const t = getMessages(locale);
      expect(t.ornamentPickTitles).toHaveLength(3);
      for (const kind of ORNAMENT_KINDS) {
        expect(t.ornamentKindNames[kind], `${locale} ${kind}`).toBeTruthy();
        // 무늬 이름의 개수가 실제로 고를 수 있는 개수와 같아야 합니다 (이름 없는 버튼이 생기지 않게)
        expect(t.ornamentOptionNames[kind].map((names) => names.length)).toEqual([...PICK_COUNTS[kind]]);
      }
    }
  });
});

describe("addedLevel (게이지에서 단계를 누르면 깜빡일 장식)", () => {
  it("0~12번은 20%, 13~25번은 40%, 26~39번은 60%에 달립니다", () => {
    expect(addedLevel(0)).toBe(2);
    expect(addedLevel(12)).toBe(2);
    expect(addedLevel(13)).toBe(4);
    expect(addedLevel(25)).toBe(4);
    expect(addedLevel(26)).toBe(6);
    expect(addedLevel(39)).toBe(6);
    expect(addedLevel(40)).toBeNull();
  });
});

describe("디자인 모음 비교 (sameDesigns)", () => {
  const a = { 0: defaultDesign(0), 5: defaultDesign(5) };
  it("내용이 같으면 새 상자여도 같다고 본다", () => {
    expect(sameDesigns(a, { 0: { ...defaultDesign(0) }, 5: { ...defaultDesign(5) } })).toBe(true);
    expect(sameDesigns({}, {})).toBe(true);
  });
  it("자리 수·색·무늬 중 하나라도 다르면 다르다고 본다", () => {
    expect(sameDesigns(a, { 0: defaultDesign(0) })).toBe(false);
    expect(sameDesigns(a, { 0: defaultDesign(0), 6: defaultDesign(5) })).toBe(false);
    const d = defaultDesign(5);
    const otherColor = ORNAMENT_COLORS.find((c) => c.key !== d.color)!.key;
    expect(sameDesigns(a, { 0: defaultDesign(0), 5: { ...d, color: otherColor } })).toBe(false);
    expect(sameDesigns(a, { 0: defaultDesign(0), 5: { ...d, picks: [d.picks[0] + 1, d.picks[1], d.picks[2]] } })).toBe(false);
  });
});
