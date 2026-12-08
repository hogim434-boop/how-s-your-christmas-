// 초대 링크의 입구입니다. 주소: /invite/초대코드 (로드맵 Task 005·008, F012)
//  - 초대 코드로 진짜 마을 이름을 찾아 보여 줍니다 (로그인 전에도 보임)
//  - 그런 마을이 없으면 "사용할 수 없는 초대 링크" 안내
//  - 로그인 안 한 사람 → (12.8) 처음 온 사람처럼 옷 입히기 → 로그인 → 바로 입주 (components/start/StartFlow.tsx 초대 모드)
//    💡 예전에는 흰 초대 카드 → 로그인 화면 → 다시 초대 카드(닉네임) 순서라 버튼을 4번 눌러야 했습니다
//  - 로그인한 사람 → 이 마을에서 쓸 닉네임을 적고 들어가기 (11.27) / 이미 주민이면 바로 그 마을로
//  - 로그인한 사람에게는 "○○ 계정으로 들어가요"와 "다른 계정으로 들어가기"를 보여 줍니다 (12.4)
//
// Next.js 16: params(주소의 [code] 부분)와 searchParams(? 뒤 값)는 Promise라서 await로 꺼내고,
// cacheComponents 모드라서 그 부분을 <Suspense>로 감쌉니다. (마을 화면과 같은 방식)

import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InviteLanding } from "@/components/invite/InviteLanding";
import { StartFlow } from "@/components/start/StartFlow";
import { LocaleProvider } from "@/components/LocaleProvider";
import { localeFromQuery, shareMetadata } from "@/i18n/shareMetadata";
import { safeInviteCode } from "@/lib/auth/next";
import { findMyVillageByInvite, getCurrentUserId, getMyLoginName, getMyLoginProvider } from "@/lib/auth/session";
import type { AuthProvider } from "@/types/domain";
import { findInvitedVillage } from "@/lib/village/invited";
import { parseInviteError } from "@/lib/village/join";
import { UI_COLORS, VILLAGE_COLORS } from "@/lib/village/theme";

async function InviteContent({ params, searchParams }: PageProps<"/invite/[code]">) {
  const code = safeInviteCode((await params).code);
  const query = await searchParams;
  // 초대 코드로 마을을 찾고, 로그인 여부도 함께 확인합니다 (서로 기다릴 필요가 없어 동시에)
  const [village, userId] = await Promise.all([findInvitedVillage(code), getCurrentUserId()]);
  // 로그인한 사람: 이미 이 마을 주민이면 닉네임을 다시 묻지 않고 바로 마을로 보냅니다
  let loginName = "";
  // 지금 로그인한 수단 (12.4: LINE·카카오 계정이 둘 다 있는 사람이 어느 계정으로 들어갈지 확인하고 바꿀 수 있게)
  let provider: AuthProvider | null = null;
  if (userId && code && village) {
    const myVillageId = await findMyVillageByInvite(code);
    if (myVillageId) redirect(`/village/${myVillageId}`);
    [loginName, provider] = await Promise.all([getMyLoginName(userId), getMyLoginProvider(userId)]);
  }

  const error = parseInviteError(query.error);

  // (12.8) 로그인 안 한 사람 + 있는 마을: 옷 입히기부터 시작하는 밤 화면 (만들기 흐름과 같은 배경)
  if (!userId && code && village && !error) {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center" style={{ backgroundColor: UI_COLORS.nightSky }}>
        <LocaleProvider linkLocale={localeFromQuery(query.lang)}>
          <StartFlow signedIn={false} invite={{ code, villageName: village.name }} />
        </LocaleProvider>
      </div>
    );
  }

  return (
    // 로그인한 사람(닉네임 정하고 입주)·없는 초대 코드·입주 실패 안내: 하늘색 배경의 흰 초대 카드
    <div className="flex min-h-dvh w-full items-center justify-center p-5" style={{ backgroundColor: VILLAGE_COLORS.sky }}>
      {/* 언어 공급은 Suspense 안쪽에 둡니다 (바깥에 두면 서버가 그린 글자와 어긋날 수 있음)
          linkLocale: 링크 끝 ?lang= 의 언어. 처음 온 사람은 이 언어로 보입니다 (components/LocaleProvider.tsx) */}
      <LocaleProvider linkLocale={localeFromQuery(query.lang)}>
        <InviteLanding
          code={code ?? ""}
          villageName={village?.name}
          loggedIn={userId !== null}
          defaultNickname={loginName}
          provider={provider}
          error={error}
        />
      </LocaleProvider>
    </div>
  );
}

/**
 * 링크 미리보기 문구를 주소의 ?lang= 언어로 정합니다. 예: /invite/abc?lang=ko → 한국어 설명
 * (?lang= 이 없거나 이상한 값이면 기본 언어)
 * 💡 generateMetadata: 페이지마다 제목·미리보기 정보를 그때그때 정하는 Next.js 기능입니다.
 */
export async function generateMetadata({ searchParams }: PageProps<"/invite/[code]">): Promise<Metadata> {
  return shareMetadata(localeFromQuery((await searchParams).lang) ?? undefined);
}

export default function InvitePage(props: PageProps<"/invite/[code]">) {
  return (
    // 배경은 안쪽 내용이 정합니다 (로그인 전 = 밤 화면, 그 밖 = 하늘색 카드). 값을 읽는 동안은 밤하늘색
    <main className="min-h-dvh w-full" style={{ backgroundColor: UI_COLORS.nightSky }}>
      <Suspense fallback={null}>
        <InviteContent {...props} />
      </Suspense>
    </main>
  );
}
