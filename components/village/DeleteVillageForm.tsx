"use client";

// 마을을 삭제하기 전에 확인받는 창의 내용입니다. (12.4 사용자 요청)
//
// 언제 뜨나요? 메뉴 맨 아래의 "마을 삭제"를 눌렀을 때
// 💡 그 마을 주민이면 누구나 지울 수 있습니다. 대신 실수로 지우지 않도록
//    "다른 주민들에게 허락을 받았나요?" 경고를 보여 주고, 확인 칸에 체크해야만 삭제 버튼이 눌립니다.

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useMessages } from "@/i18n/LocaleContext";
import { UI_COLORS } from "@/lib/village/theme";
import { Sentences } from "@/components/ui/Sentences";

interface DeleteVillageFormProps {
  /** 지울 마을 이름 (설명 글에 넣어 "어느 마을인지" 한 번 더 보여 줍니다) */
  villageName: string;
  /** 삭제 버튼을 눌렀을 때. 끝날 때까지 기다립니다 */
  onConfirm: () => Promise<void>;
}

/** 위험한 버튼 (빨간 바탕 + 흰 글자). 체크하기 전에는 회색으로 잠겨 있습니다 */
export const DANGER_BUTTON =
  "flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#d64545] text-[15px] font-semibold text-white transition active:scale-[0.98] disabled:bg-[#c9ccd8]";

export default function DeleteVillageForm({ villageName, onConfirm }: DeleteVillageFormProps) {
  const t = useMessages();
  // 허락을 받았다고 체크했는지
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
      {/* 경고: 빨간 삼각형 + 굵은 질문 + 설명 */}
      <div className="flex flex-col items-center gap-2 rounded-2xl px-4 py-5 text-center" style={{ backgroundColor: "#fdeeee" }}>
        <TriangleAlert className="size-8" style={{ color: "#d64545" }} aria-hidden="true" />
        <p role="alert" className="text-base font-bold" style={{ color: "#b42f2f" }}>
          {t.villageDeleteWarning}
        </p>
        <p className="text-sm" style={{ color: UI_COLORS.muted }}>
          <Sentences text={t.villageDeleteDesc.replace("{village}", villageName)} />
        </p>
      </div>
      {/* 확인 칸: 줄 전체를 눌러도 체크됩니다 (💡 <label>로 감싸면 글자를 눌러도 체크 칸이 눌립니다) */}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-4 py-3" style={{ backgroundColor: UI_COLORS.surface }}>
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="size-5 shrink-0 accent-[#d64545]"
        />
        <span className="text-sm font-semibold">{t.villageDeleteAgree}</span>
      </label>
      <button type="submit" className={DANGER_BUTTON} disabled={!agreed || deleting}>
        {t.villageDeleteConfirm}
      </button>
    </form>
  );
}
