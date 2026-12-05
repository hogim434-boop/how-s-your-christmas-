"use client";

// 계정을 삭제하기 전에 확인받는 창의 내용입니다. (12.5 사용자 요청)
//
// 언제 뜨나요? 메뉴 맨 아래의 "계정 삭제"를 눌렀을 때
// 💡 마을 삭제 확인 창(DeleteVillageForm)과 같은 모양입니다:
//    빨간 경고 → 확인 칸에 체크해야만 빨간 삭제 버튼이 눌립니다.

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useMessages } from "@/i18n/LocaleContext";
import { UI_COLORS } from "@/lib/village/theme";
import { Sentences } from "@/components/ui/Sentences";
import { DANGER_BUTTON } from "@/components/village/DeleteVillageForm";

interface DeleteAccountFormProps {
  /** 삭제 버튼을 눌렀을 때. 끝날 때까지 기다립니다 */
  onConfirm: () => Promise<void>;
}

export default function DeleteAccountForm({ onConfirm }: DeleteAccountFormProps) {
  const t = useMessages();
  // "모두 사라진다는 걸 이해했어요"에 체크했는지
  const [agreed, setAgreed] = useState(false);
  // 지우는 중에는 버튼을 잠가 두 번 눌리지 않게 합니다
  const [deleting, setDeleting] = useState(false);

  const handleSubmit = async () => {
    if (!agreed || deleting) return;
    setDeleting(true);
    try {
      await onConfirm();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        // 기본 동작(페이지 새로고침)을 막습니다
        e.preventDefault();
        void handleSubmit();
      }}
    >
      <div className="flex flex-col items-center gap-2 rounded-2xl px-4 py-5 text-center" style={{ backgroundColor: "#fdeeee" }}>
        <TriangleAlert className="size-8" style={{ color: "#d64545" }} aria-hidden="true" />
        <p role="alert" className="text-base font-bold" style={{ color: "#b42f2f" }}>
          {t.accountDeleteWarning}
        </p>
        <p className="text-sm" style={{ color: UI_COLORS.muted }}>
          <Sentences text={t.accountDeleteDesc} />
        </p>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-4 py-3" style={{ backgroundColor: UI_COLORS.surface }}>
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="size-5 shrink-0 accent-[#d64545]"
        />
        <span className="text-sm font-semibold">{t.accountDeleteAgree}</span>
      </label>
      <button type="submit" className={DANGER_BUTTON} disabled={!agreed || deleting}>
        {t.accountDeleteConfirm}
      </button>
    </form>
  );
}
