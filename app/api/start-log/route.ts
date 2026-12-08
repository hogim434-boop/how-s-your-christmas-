// 로그인 전 "마을 만들기" 흐름의 단계 기록을 받아 데이터베이스에 넣는 통로입니다. (12.7, 마이그레이션 36)
// 브라우저는 lib/start/funnelLog.ts의 recordStartStep으로 여기에 보냅니다.
//
// 💡 왜 브라우저가 데이터베이스로 바로 보내지 않고 여기를 거치나요?
//    로그인 버튼을 누르면 페이지가 곧바로 LINE·구글로 넘어갑니다. 이때 보통 통신은 끊기기 쉽습니다.
//    navigator.sendBeacon은 "페이지를 떠나도 끝까지 보내 주는" 전송인데, 같은 사이트 주소로 보낼 때 가장 확실해서 여기를 거칩니다.
// 💡 결과는 대시보드 private.start_funnel_daily 에서 봅니다.
// 💡 (12.8) 초대받은 사람의 로그인 전 단계(guest_dress_done·guest_login_tap)도 같은 이유로 여기를 거칩니다.
//    이때는 초대 코드(invite)가 함께 오고, 초대 흐름 기록(invite_funnel_events, 마이그레이션 39)에 넣습니다.

import { createClient } from "@/lib/supabase/server";
import { isStartStep } from "@/lib/start/funnelSteps";

/** 기록용 짧은 글자만 받습니다 (영문·숫자·_·-) */
const SHORT = /^[A-Za-z0-9_-]{1,64}$/;

export async function POST(request: Request) {
  let data: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 1_000) return new Response(null, { status: 413 });
    data = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const { step, detail, visitor, invite } = data;
  // 초대받은 사람의 로그인 전 단계 (12.8)
  if (step === "guest_dress_done" || step === "guest_login_tap") {
    if (typeof invite !== "string" || !SHORT.test(invite) || typeof visitor !== "string" || !SHORT.test(visitor)) {
      return new Response(null, { status: 400 });
    }
    const supabase = await createClient();
    const { error } = await supabase.rpc("record_invite_guest_step", { p_code: invite, p_step: step, p_visitor: visitor });
    if (error) console.error("[start-log] invite", error.message);
    return new Response(null, { status: 204 });
  }
  if (!isStartStep(step) || typeof visitor !== "string" || !SHORT.test(visitor)) {
    return new Response(null, { status: 400 });
  }
  const safeDetail = typeof detail === "string" && SHORT.test(detail) ? detail.slice(0, 32) : "";

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_start_step", { p_step: step, p_detail: safeDetail, p_visitor: visitor });
  if (error) console.error("[start-log]", error.message);
  return new Response(null, { status: 204 });
}
