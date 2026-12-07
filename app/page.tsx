// 첫 화면 = 로그인 화면입니다. 주소: /  (초대로 왔으면 /?invite=코드)
// (로드맵 Task 005·007. 이미 로그인한 사람은 이 화면을 건너뛰고 알맞은 화면으로 갑니다)
//
// Next.js 16: searchParams(주소의 ? 뒤 값)는 Promise라서 await로 꺼냅니다.
// 이 프로젝트는 cacheComponents 모드라서, 이런 "요청마다 달라지는 값"을 읽는 부분만 <Suspense>로 감쌉니다.
// 값을 읽는 동안에는 초대 표시가 없는 로그인 화면(fallback)이 먼저 보입니다.

import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { parseAuthError, parseNotice, resolveAfterLogin, safeInviteCode, safeNextPath } from "@/lib/auth/next";
import { getCurrentUserId, getLastVillageId, getMyVillageIds } from "@/lib/auth/session";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { LocaleProvider } from "@/components/LocaleProvider";
import { localeFromQuery, shareMetadata } from "@/i18n/shareMetadata";
import { LandingVideo } from "@/components/auth/LandingVideo";
import { LogoGlowProvider } from "@/components/auth/LogoGlow";
import { ArrivalBeacon } from "@/components/auth/ArrivalBeacon";
import { findInvitedVillage } from "@/lib/village/invited";

/** 주소의 ? 뒤 값은 같은 이름이 여러 번 오면 배열이 됩니다. 그때는 첫 번째만 씁니다 */
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// 주소의 ? 뒤 값(초대 코드, 돌아갈 주소, 안내 종류)과 로그인 상태를 읽는 부분
async function LoginContent({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const query = await searchParams;
  // 주소로 받은 값은 누구나 바꿀 수 있으므로, 안전한 모양인지 확인한 것만 씁니다 (lib/auth/next.ts)
  const inviteCode = safeInviteCode(first(query.invite)) ?? undefined;
  const next = safeNextPath(first(query.next)) ?? undefined;

  // 이미 로그인한 사람은 로그인 화면을 볼 필요가 없습니다 → 알맞은 화면으로
  const userId = await getCurrentUserId();
  if (userId) {
    redirect(
      resolveAfterLogin({
        next,
        inviteCode,
        villageIds: await getMyVillageIds(userId),
        lastVillageId: await getLastVillageId(),
      }),
    );
  }

  // 초대 링크로 왔으면 어느 마을에 초대받았는지 이름을 찾아 보여 줍니다 (없는 코드면 표시하지 않음)
  const invited = inviteCode ? await findInvitedVillage(inviteCode) : null;
  return (
    // linkLocale: 주소 끝 ?lang= 의 언어. 처음 온 사람은 이 언어로 보입니다 (components/LocaleProvider.tsx)
    <LocaleProvider linkLocale={localeFromQuery(query.lang)}>
      <LoginScreen
        inviteCode={inviteCode}
        inviteVillageName={invited?.name}
        next={next}
        error={parseAuthError(first(query.error))}
        notice={parseNotice(first(query.notice))}
      />
    </LocaleProvider>
  );
}

/** 링크 미리보기 문구를 주소의 ?lang= 언어로 정합니다. 예: /?lang=ko → 한국어 설명 */
export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  return shareMetadata(localeFromQuery((await searchParams).lang) ?? undefined);
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    // h-dvh: 휴대폰 주소창 높이까지 고려한 "실제 화면 높이"만큼 채웁니다.
    <main className="relative h-dvh w-full overflow-hidden">
      {/* 도착 기록: HTML이 도착하자마자 보냅니다 (화면 준비 전에 떠난 사람도 세기 위해, 12.8) */}
      <ArrivalBeacon />
      {/* LogoGlowProvider: 배경 영상이 "별이 떴다"고 알리면 로고가 빛나도록 둘을 잇는 통로 (12.6) */}
      <LogoGlowProvider>
        {/* 배경: 마을 영상이 화면 전체를 차지합니다 (12.6: 3D 장면 → 영상, components/auth/LandingVideo.tsx) */}
        {/* pointer-events-none: 구경만 하는 배경이라 손가락·마우스에 반응하지 않습니다. bg: 영상이 뜨기 전의 밤하늘색 */}
        <div className="pointer-events-none absolute inset-0 bg-[#1c2550]">
          <LandingVideo />
        </div>

        {/* LocaleProvider(언어 공급)는 Suspense "안쪽"에 둡니다.
            바깥에 두면, 안쪽 내용이 준비되기 전에 언어가 먼저 바뀌어 서버가 그린 글자와 어긋납니다 */}
        <Suspense
          fallback={
            <LocaleProvider>
              <LoginScreen />
            </LocaleProvider>
          }
        >
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </LogoGlowProvider>
    </main>
  );
}
