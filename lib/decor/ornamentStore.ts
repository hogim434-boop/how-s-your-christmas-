// 트리 장식의 디자인을 데이터베이스에서 읽고 바꾸는 곳입니다. 브라우저에서 부릅니다. (Task 027)
//
// 💡 브라우저에서 바로 불러도 안전한 이유: 규칙은 데이터베이스 함수가 지킵니다.
//    - 그 마을의 주민만 읽고 바꿀 수 있음
//    - 종류·색·무늬·자리 번호가 목록에 있는 값일 때만 저장
//    - 누가 바꿨는지는 저장하지 않음
//    화면은 "부탁"만 하고, 안 되는 일은 데이터베이스가 거절합니다.

import { createClient } from "@/lib/supabase/client";
import { toDesigns, type OrnamentDesign, type OrnamentDesigns } from "./treeOrnaments";

/** 마을에서 주민들이 바꾼 디자인을 다시 읽습니다. 실패하면 null */
export async function fetchDesigns(villageId: string): Promise<OrnamentDesigns | null> {
  const { data, error } = await createClient().rpc("village_ornaments", { p_village: villageId });
  if (error || !data) return null;
  return toDesigns(data);
}

/** 트리의 한 자리에 달린 장식의 디자인을 바꿉니다. 성공하면 true */
export async function saveDesign(villageId: string, slot: number, design: OrnamentDesign): Promise<boolean> {
  const { error } = await createClient().rpc("set_ornament_design", {
    p_village: villageId,
    p_slot: slot,
    p_kind: design.kind,
    p_color: design.color,
    p_pick2: design.picks[0],
    p_pick3: design.picks[1],
    p_pick4: design.picks[2],
  });
  return !error;
}
