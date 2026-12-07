"use client";

// 첫 화면의 「ログイン」을 누르면 아래에서 올라오는 로그인 창입니다. (12.8 사용자 결정)
// 안에는 언어별 큰 로그인 버튼 하나 + 「他の方法でログイン」(LoginButtons)이 들어갑니다.
//
// 💡 왜 아래에서 올라오는 창인가요?
//    예전에는 오른쪽 위 「ログイン」을 누르면 화면 맨 아래에 버튼이 펼쳐져서, 누른 곳과 바뀐 곳이 멀었습니다.
//    아래에서 올라오는 창은 휴대폰에서 흔한 모양이고, 뒤 화면이 보여서 "잠깐 로그인하고 돌아온다"는 느낌을 줍니다.
//    (NN/g: 짧고 금방 끝나는 일에 맞음. 우리 로그인은 버튼 한 번이면 끝남)
// 💡 닫는 방법: ✕ · 어두운 바깥 누르기 · 휴대폰 뒤로 가기 · Esc
//    뒤로 가기로 닫히게 하려고, 창을 열 때 주소 기록을 하나 더해 둡니다(pushState).

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useMessages } from "@/i18n/LocaleContext";
import { LoginButtons } from "./LoginButtons";

interface LoginSheetProps {
  open: boolean;
  onClose: () => void;
  /** 로그인 주소 뒤에 붙일 값 (?next=...). 없으면 빈 글자 */
  query: string;
}

/** 창이 열려 있다는 표시 (주소 기록에 함께 적어, 뒤로 가기를 알아봅니다) */
const SHEET_STATE = "hycLoginSheet";

export function LoginSheet({ open, onClose, query }: LoginSheetProps) {
  const t = useMessages();
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // 뒤로 가기 = 창 닫기: 기록을 하나 더해 두고, 뒤로 가면(popstate) 닫습니다
    window.history.pushState({ ...window.history.state, [SHEET_STATE]: true }, "");
    const onPop = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") window.history.back();
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    // 키보드·화면 읽기 도구 사용자를 위해 창 안(닫기 버튼)으로 초점을 옮깁니다
    closeButton.current?.focus();
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  // ✕·바깥 누르기: 더해 둔 기록을 되돌리면 popstate가 와서 닫힙니다 (기록이 쌓이지 않게)
  const close = () => {
    if (window.history.state?.[SHEET_STATE]) window.history.back();
    else onClose();
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center">
      {/* 어두운 바깥: 누르면 닫힙니다. 화면 읽기 도구에는 ✕ 버튼이 있으니 숨깁니다 */}
      <div aria-hidden="true" onClick={close} className="absolute inset-0 bg-[#05081a]/55 motion-safe:animate-[sheet-fade_200ms_ease-out]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.loginLink}
        className="relative w-full max-w-md rounded-t-[28px] border-t border-white/15 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 text-white backdrop-blur-xl motion-safe:animate-[sheet-up_260ms_cubic-bezier(0.2,0.8,0.2,1)]"
        style={{ backgroundColor: "rgba(20, 26, 54, 0.92)" }}
      >
        {/* 손잡이 모양 (끌어내리기는 없고, 아래에서 올라온 창이라는 표시) */}
        <div aria-hidden="true" className="mx-auto mb-2 h-1 w-10 rounded-full bg-white/25" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[17px] font-bold tracking-tight">{t.loginLink}</h2>
          <button
            ref={closeButton}
            type="button"
            onClick={close}
            aria-label={t.close}
            className="-mr-2 flex size-11 items-center justify-center rounded-full text-white/70 transition hover:text-white active:scale-90"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <LoginButtons query={query} />
      </div>
    </div>
  );
}
