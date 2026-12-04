// 브라우저에서 난 오류를 받아 서버 기록(로그)에 남기는 통로입니다. (12.4)
// app/global-error.tsx가 오류 화면을 띄울 때 여기로 오류 내용을 보냅니다.
//
// 💡 기록은 어디서 보나요?
//    Vercel 대시보드 → 프로젝트 → Logs 탭에서 "[client-error]"로 검색하면 나옵니다.
//    데이터베이스에는 저장하지 않습니다 (개인 정보 없이 오류 내용·주소·기기 종류만 남김).

/** 너무 긴 글은 잘라서 남깁니다 (로그가 넘치지 않게) */
function clip(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

export async function POST(request: Request) {
  let data: Record<string, unknown>;
  try {
    // 글 크기가 크면(10KB 넘음) 받지 않습니다
    const text = await request.text();
    if (text.length > 10_000) return new Response(null, { status: 413 });
    data = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }

  console.error(
    "[client-error]",
    JSON.stringify({
      name: clip(data.name, 100),
      message: clip(data.message, 500),
      digest: clip(data.digest, 100),
      autoReload: data.autoReload === true,
      url: clip(data.url, 300),
      userAgent: clip(data.userAgent, 300),
      stack: clip(data.stack, 2000),
    }),
  );
  return new Response(null, { status: 204 });
}
