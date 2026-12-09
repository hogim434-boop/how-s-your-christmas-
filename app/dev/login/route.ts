// 🧪 개발용 로그인 (12.9 유료 편지지 결제 시험용): 주소 /dev/login
//
// LINE·카카오·구글 로그인은 localhost 주소가 등록되어 있지 않아 내 컴퓨터에서는 로그인할 수 없습니다.
// 그래서 내 컴퓨터(localhost)에서만, 시험 전용 계정으로 바로 로그인시켜 시험 마을로 보냅니다.
//  - 시험 계정 2개: 「テスト」(로그인하는 사람), 「テスト友達」(편지를 받을 사람)
//  - 시험 마을 1개: 「決済テスト」 (둘이 주민)
// ⚠️ 운영 서비스에서는 열리지 않습니다: 개발 모드 + localhost 접속일 때만 동작하고, 아니면 "없는 페이지"로 답합니다
// ⚠️ 데이터베이스는 운영과 같은 곳이라, 시험이 끝나면 시험 계정·마을을 지웁니다

import { NextResponse, type NextRequest } from "next/server";
import { devToolsEnabled } from "@/lib/auth/next";
import { ensureUser } from "@/lib/auth/ensureUser";
import { googleEmail } from "@/lib/auth/googleUrls";
import { signInGoogleUser } from "@/lib/auth/lineSession";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const VILLAGE_NAME = "決済テスト";

export async function GET(request: NextRequest) {
  const host = request.nextUrl.hostname;
  if (!devToolsEnabled() || process.env.NODE_ENV !== "development" || (host !== "localhost" && host !== "127.0.0.1")) {
    return new NextResponse(null, { status: 404 });
  }
  const admin = createAdminClient();

  // ① 편지를 받을 시험 친구 계정 (없으면 만들기). generateLink는 메일을 보내지 않고 계정 번호만 알려 줍니다
  const friendEmail = googleEmail("devtest-b");
  await admin.auth.admin.createUser({ email: friendEmail, email_confirm: true, user_metadata: { provider: "google", name: "テスト友達" } });
  const { data: friendLink } = await admin.auth.admin.generateLink({ type: "magiclink", email: friendEmail });
  const friendId = friendLink?.user?.id;
  if (!friendId) return new NextResponse("시험 친구 계정을 만들지 못했습니다", { status: 500 });
  await ensureUser({ id: friendId, provider: "google", providerUserId: "devtest-b", name: "テスト友達", inviteCode: null });

  // ② 나(시험 계정)로 로그인 → 쿠키에 로그인 상태가 저장됩니다
  const supabase = await createClient();
  const myId = await signInGoogleUser(supabase, { sub: "devtest-a", name: "テスト" }, null);

  // ③ 시험 마을 찾기 (없으면 만들고 시험 친구를 주민으로 넣기)
  const { data: mine } = await admin.from("residents").select("village_id, villages!inner(name)").eq("user_id", myId).eq("villages.name", VILLAGE_NAME).limit(1);
  let villageId = mine?.[0]?.village_id;
  if (!villageId) {
    const { data: created, error } = await supabase.rpc("create_village", { p_kind: "friends", p_name: VILLAGE_NAME, p_capacity: 3 });
    const village = Array.isArray(created) ? created[0] : created;
    if (error || !village) return new NextResponse(`시험 마을을 만들지 못했습니다: ${error?.message}`, { status: 500 });
    villageId = village.id as string;
    const { error: joinError } = await admin.from("residents").insert({ village_id: village.id, user_id: friendId, nickname: "テスト友達" });
    if (joinError) return new NextResponse(`시험 친구를 넣지 못했습니다: ${joinError.message}`, { status: 500 });
  }
  return NextResponse.redirect(new URL(`/village/${villageId}`, request.url));
}
