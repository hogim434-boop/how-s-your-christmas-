"use client";

// 초대 링크를 보여 주고, 카카오톡·LINE·인스타그램 DM으로 바로 보내거나 복사하는 부품입니다. (12.4)
// 마을을 만든 직후 화면(CreateVillageForm)과 마을 안 메뉴의 "초대" 창(VillageView)이 함께 씁니다.
//
// 버튼이 하는 일
//  - 카카오톡: 카카오 스크립트의 sendScrap으로 공유 창을 엽니다. 카카오가 초대 페이지의 미리보기(제목·그림)를 읽어 카드로 보내 줍니다.
//              스크립트를 못 쓰면(키 없음·불러오기 실패) 링크를 복사하고 "카카오톡에 붙여 넣어 주세요"라고 안내합니다.
//  - LINE:     LINE 공식 공유 주소(line.me/R/share)를 엽니다. 키가 필요 없습니다.
//  - 인스타 DM: 인스타에는 공식 공유 주소가 없습니다.
//              · 아이폰: 비공식 앱 주소(instagram://sharesheet)로 인스타의 "보내기" 창을 바로 엽니다 (12.4 시도).
//                잠시 뒤에도 인스타로 넘어가지 않았으면 실패로 보고, 다음에 누를 때는 휴대폰 공유 창을 엽니다
//              · 그 밖의 휴대폰: 휴대폰의 기본 "공유하기" 창을 엽니다. 거기서 인스타그램을 고르면 링크가 담긴 DM 화면이 뜹니다
//              · 공유 창이 없는 브라우저(컴퓨터 등): 링크를 복사해 두고 인스타 DM 목록을 엽니다
//              받은 사람이 DM에서 링크를 누르면 인스타 안에서 열립니다. LINE 버튼은 LIFF로 LINE 앱을 엽니다 (12.6).
//  - 링크 복사: 지금까지처럼 복사만 합니다.
//  - 다른 앱:   휴대폰의 기본 "공유하기" 창 (그 기능이 없는 브라우저에서는 버튼을 숨깁니다)
//
// 💡 버튼 순서는 화면 언어에 따라 바꿉니다: 한국어는 카카오톡이 위, 일본어는 LINE이 위 (나라마다 많이 쓰는 메신저가 달라서)

import { useContext, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Copy, MessageCircle, Share2 } from "lucide-react";
import { KakaoSdkScript } from "@/components/kakao/KakaoSdkScript";
import { InstagramIcon } from "@/components/ui/InstagramIcon";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/styles";
import { LocaleContext, useMessages } from "@/i18n/LocaleContext";
import { getPlainMessages } from "@/i18n/messages";
import { readyKakaoSdk } from "@/lib/kakao/sdk";
import {
  INSTAGRAM_DM_URL,
  canNativeShare,
  copyText,
  instagramShareUrl,
  isIOS,
  lineShareUrl,
  nativeShare,
} from "@/lib/village/invite";
import { recordInviteShare, type InviteShareKind } from "@/lib/village/inviteLog";
import { UI_COLORS } from "@/lib/village/theme";
import { Sentences } from "@/components/ui/Sentences";

/** 메신저 공식 색 (로그인 화면 버튼과 같은 색) */
const KAKAO_STYLE = { backgroundColor: "#FEE500", color: "#191600" };
const LINE_STYLE = { backgroundColor: "#06C755", color: "#ffffff" };
/** 인스타그램 로고처럼 주황→분홍→보라로 번지는 색 */
const INSTAGRAM_STYLE = {
  backgroundImage: "linear-gradient(45deg, #F58529, #DD2A7B 50%, #8134AF 80%, #515BD4)",
  color: "#ffffff",
};

// "기본 공유하기 창을 쓸 수 있나"는 브라우저에서만 알 수 있습니다.
// useSyncExternalStore: 서버에서 그릴 때는 false로, 브라우저에서는 실제 값으로 읽게 해 줍니다 (화면이 어긋나는 오류 방지)
const subscribeNothing = () => () => {};
const serverFalse = () => false;

/** 인스타 앱 주소를 연 뒤, 이 시간(밀리초) 안에 화면이 인스타로 넘어가지 않으면 실패로 봅니다 */
const INSTAGRAM_OPEN_WAIT_MS = 2500;

interface InviteSharePanelProps {
  /** 초대 링크 전체 주소 */
  link: string;
  /** 초대 문구에 넣을 마을 이름 */
  villageName: string;
  /** 버튼 기록에 쓰는 마을 id. 없으면(체험 마을 등) 기록하지 않습니다 */
  villageId?: string;
}

export function InviteSharePanel({ link, villageName, villageId }: InviteSharePanelProps) {
  const t = useMessages();
  const locale = useContext(LocaleContext);
  const showMore = useSyncExternalStore(subscribeNothing, canNativeShare, serverFalse);
  // 버튼을 누른 결과 안내 (null이면 아무것도 안 보임). failed면 강조색으로 보여 줍니다
  const [status, setStatus] = useState<{ text: string; failed: boolean } | null>(null);
  // 인스타 앱 주소가 한 번 실패했으면 true → 다음부터는 휴대폰 공유 창을 엽니다 (이 창을 닫으면 다시 처음부터)
  const instagramAppFailed = useRef(false);

  // 밖으로 보내는 글이라, 화면용 보이지 않는 줄바꿈 글자(\u200B)가 없는 "원래 글자" 문구를 씁니다
  const message = getPlainMessages(locale).inviteMessage.replace("{name}", villageName);

  // 어느 버튼을 눌렀는지 기록 (관리용 sign up log에서 봄). 기다리지 않으므로 "누른 그 순간" 동작을 막지 않습니다
  function record(kind: InviteShareKind) {
    if (villageId) recordInviteShare(villageId, kind);
  }

  async function copyLink() {
    record("copy");
    const ok = await copyText(link);
    setStatus(ok ? { text: t.inviteCopied, failed: false } : { text: t.inviteCopyFailed, failed: true });
  }

  function shareKakao() {
    record("kakao");
    // ⚠️ 휴대폰은 "누른 그 순간"에만 다른 앱(카카오톡)을 열어 줍니다. 그래서 기다리는 일 없이 바로 부릅니다
    const sdk = readyKakaoSdk();
    if (sdk) {
      try {
        sdk.Share.sendScrap({ requestUrl: link });
        setStatus(null);
        return;
      } catch {
        // 스크립트가 실패하면 아래 예비 방법으로
      }
    }
    // 예비 방법: 링크를 복사해 두고 붙여 넣으라고 안내합니다
    void copyText(link).then((ok) =>
      setStatus(ok ? { text: t.inviteKakaoFallback, failed: false } : { text: t.inviteCopyFailed, failed: true }),
    );
  }

  /**
   * 아이폰: 인스타 앱의 "보내기" 창을 바로 엽니다.
   * 💡 앱이 열리면 이 페이지는 뒤로 숨겨집니다(visibilitychange). 정해 둔 시간 안에 숨겨지지 않으면 실패로 봅니다.
   *    Safari의 "Instagram에서 여시겠습니까?" 확인창에서 오래 머문 경우처럼, 늦게라도 넘어가면 실패 표시를 지웁니다.
   */
  function tryInstagramApp() {
    let opened = false;
    const onHide = () => {
      if (document.visibilityState !== "hidden") return;
      opened = true;
      instagramAppFailed.current = false;
      setStatus(null);
      document.removeEventListener("visibilitychange", onHide);
    };
    document.addEventListener("visibilitychange", onHide);
    // assign: 지금 창에서 앱 주소를 엽니다 (location.href = ... 와 같은 일)
    window.location.assign(instagramShareUrl(message, link));
    window.setTimeout(() => {
      if (opened) return;
      // ⚠️ 시간이 지난 뒤에는 휴대폰이 공유 창을 열어 주지 않습니다 (누른 그 순간에만 허락). 그래서 한 번 더 누르게 안내합니다
      instagramAppFailed.current = true;
      setStatus({ text: t.inviteInstagramRetry, failed: true });
    }, INSTAGRAM_OPEN_WAIT_MS);
  }

  async function shareInstagram() {
    record("instagram");
    // ⚠️ 앱 열기·공유 창·복사는 "누른 그 순간"에만 허락되므로, 기다리는 일 없이 바로 부릅니다
    if (!instagramAppFailed.current && isIOS(navigator.userAgent, navigator.maxTouchPoints)) {
      tryInstagramApp();
      return;
    }
    if (canNativeShare()) {
      const ok = await nativeShare(message, link);
      setStatus(ok ? null : { text: t.inviteShareFailed, failed: true });
      return;
    }
    // 예비 방법: 링크를 복사해 두고 새 창으로 인스타 DM 목록을 엽니다
    const copying = copyText(link);
    window.open(INSTAGRAM_DM_URL, "_blank", "noopener,noreferrer");
    const ok = await copying;
    setStatus(ok ? { text: t.inviteInstagramCopied, failed: false } : { text: t.inviteCopyFailed, failed: true });
  }

  async function shareMore() {
    record("more");
    const ok = await nativeShare(message, link);
    setStatus(ok ? null : { text: t.inviteShareFailed, failed: true });
  }

  const kakaoButton: ReactNode = (
    <button key="kakao" type="button" onClick={shareKakao} className={PRIMARY_BUTTON} style={KAKAO_STYLE}>
      <MessageCircle className="size-5" fill="currentColor" aria-hidden="true" />
      {t.inviteShareKakao}
    </button>
  );
  // LINE은 주소를 여는 것뿐이라 <a> 링크로 만듭니다 (새 창으로 열어, 지금 화면은 그대로 둡니다)
  const lineButton: ReactNode = (
    <a
      key="line"
      href={lineShareUrl(message, link)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        record("line");
        setStatus(null);
      }}
      className={PRIMARY_BUTTON}
      style={LINE_STYLE}
    >
      <MessageCircle className="size-5" aria-hidden="true" />
      {t.inviteShareLine}
    </a>
  );
  // 인스타 DM: 공유 창을 열거나(휴대폰), 복사 + DM 목록 열기(컴퓨터)
  const instagramButton: ReactNode = (
    <button key="instagram" type="button" onClick={shareInstagram} className={PRIMARY_BUTTON} style={INSTAGRAM_STYLE}>
      <InstagramIcon className="size-5" aria-hidden="true" />
      {t.inviteShareInstagram}
    </button>
  );
  const messengers =
    locale === "ko" ? [kakaoButton, lineButton, instagramButton] : [lineButton, instagramButton, kakaoButton];

  return (
    <div className="flex flex-col gap-2">
      {/* 카카오 공유에 쓰는 스크립트 (키가 없으면 아무것도 싣지 않음) */}
      <KakaoSdkScript />
      <p className="text-sm font-semibold">{t.inviteLinkLabel}</p>
      {/* select-all: 버튼이 다 막힌 브라우저에서도 길게 눌러 전체를 고를 수 있게 */}
      <p className="select-all break-all rounded-2xl px-4 py-3.5 text-sm" style={{ backgroundColor: UI_COLORS.surface }}>
        {link}
      </p>

      {messengers}

      <div className={showMore ? "grid grid-cols-2 gap-2" : "flex"}>
        <button type="button" onClick={copyLink} className={SECONDARY_BUTTON}>
          <Copy className="size-5" aria-hidden="true" />
          {t.inviteCopyButton}
        </button>
        {showMore && (
          <button type="button" onClick={shareMore} className={SECONDARY_BUTTON}>
            <Share2 className="size-5" aria-hidden="true" />
            {t.inviteShareMore}
          </button>
        )}
      </div>

      {/* 결과 안내 (화면 읽기 도구도 읽어 주도록 role="status") */}
      <p role="status" className="min-h-5 text-center text-xs" style={{ color: status?.failed ? UI_COLORS.accent : UI_COLORS.muted }}>
        <Sentences text={status?.text ?? ""} />
      </p>
    </div>
  );
}
