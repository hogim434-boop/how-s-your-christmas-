import { describe, expect, it, vi } from "vitest";

// 진짜 데이터베이스에 연결하지 않도록, 연결 도구를 가짜로 바꿉니다.
// rpc가 불리면 그 인자를 기억해 두고 정해 둔 결과를 돌려줍니다.
const rpc = vi.fn();
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc }) }));

import { nameChangeNotice, renameErrorOf, renameVillage } from "./rename";

describe("renameVillage", () => {
  it("빈 이름·21자 이름은 데이터베이스에 보내지도 않고 거절한다", async () => {
    rpc.mockClear();
    expect(await renameVillage("v1", "   ")).toEqual({ ok: false, reason: "invalidName" });
    expect(await renameVillage("v1", "가".repeat(21))).toEqual({ ok: false, reason: "invalidName" });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("앞뒤 띄어쓰기를 빼고 보낸다", async () => {
    rpc.mockClear();
    rpc.mockResolvedValueOnce({ data: "눈사람 모임", error: null });
    expect(await renameVillage("v1", "  눈사람 모임  ")).toEqual({ ok: true, name: "눈사람 모임" });
    expect(rpc).toHaveBeenCalledWith("rename_village", { p_village: "v1", p_name: "눈사람 모임" });
  });
  it("20자(이모지도 한 글자)까지는 된다", async () => {
    rpc.mockResolvedValueOnce({ data: "🎄".repeat(20), error: null });
    expect(await renameVillage("v1", "🎄".repeat(20))).toEqual({ ok: true, name: "🎄".repeat(20) });
  });
  it("주민이 아니면 데이터베이스가 거절한다", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "not_resident" } });
    expect(await renameVillage("v1", "새 이름")).toEqual({ ok: false, reason: "notResident" });
  });
});

describe("renameErrorOf", () => {
  it("오류 글을 실패 이유로 바꾼다", () => {
    expect(renameErrorOf("not_resident")).toBe("notResident");
    expect(renameErrorOf("invalid_name")).toBe("invalidName");
    expect(renameErrorOf('violates check constraint "villages_name_check"')).toBe("invalidName");
    expect(renameErrorOf("Failed to fetch")).toBe("failed");
    expect(renameErrorOf(undefined)).toBe("failed");
  });
});

describe("nameChangeNotice", () => {
  it("이름이 그대로면 아무것도 안 한다", () => {
    expect(nameChangeNotice("A", { name: "A", changedBy: "u2" }, "u1")).toBeNull();
  });
  it("다른 주민이 바꿨으면 누가 바꿨는지 함께 알려 준다", () => {
    expect(nameChangeNotice("A", { name: "B", changedBy: "u2" }, "u1")).toEqual({ name: "B", by: "u2" });
  });
  it("내가 (다른 기기에서) 바꿨거나 누가 바꿨는지 모르면 이름만 조용히 바꾼다", () => {
    expect(nameChangeNotice("A", { name: "B", changedBy: "u1" }, "u1")).toEqual({ name: "B", by: null });
    expect(nameChangeNotice("A", { name: "B", changedBy: null }, "u1")).toEqual({ name: "B", by: null });
  });
});
