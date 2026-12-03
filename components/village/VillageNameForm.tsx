"use client";

// 마을 이름을 바꾸는 입력 창의 내용입니다. (12.3 사용자 요청, 로드맵 Task 032)
//
// 언제 뜨나요? 메뉴의 "마을 이름" 줄을 눌렀을 때
// 💡 마을을 만든 사람이 아니어도, 그 마을 주민이면 누구나 바꿀 수 있습니다.
// 모양은 닉네임 바꾸기 창(NicknameForm.tsx)과 같습니다.

import { useState } from "react";
import { PRIMARY_BUTTON } from "@/components/ui/styles";
import { useMessages } from "@/i18n/LocaleContext";
import { validateVillageName, VILLAGE_NAME_MAX } from "@/lib/villages/rules";
import { UI_COLORS } from "@/lib/village/theme";

interface VillageNameFormProps {
  /** 지금 마을 이름 (입력칸에 미리 채웁니다) */
  currentName: string;
  /** 확인 버튼을 눌렀을 때. 저장이 끝날 때까지 기다립니다 */
  onConfirm: (name: string) => Promise<void>;
}

export default function VillageNameForm({ currentName, onConfirm }: VillageNameFormProps) {
  const t = useMessages();
  const [name, setName] = useState(currentName);
  // 저장 중에는 버튼을 잠가 두 번 눌리지 않게 합니다
  const [saving, setSaving] = useState(false);
  const check = validateVillageName(name);

  const handleSubmit = async () => {
    if (check !== "ok" || saving) return;
    setSaving(true);
    try {
      await onConfirm(name.trim());
    } finally {
      setSaving(false);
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
      <p className="text-sm leading-relaxed" style={{ color: UI_COLORS.muted }}>
        {t.villageRenameDesc}
      </p>
      <div className="flex flex-col gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.villageNamePlaceholder}
          aria-label={t.villageNameLabel}
          autoComplete="off"
          // text-base(16px): 아이폰이 입력할 때 화면을 확대하지 않는 최소 글자 크기
          className="h-13 w-full rounded-2xl border border-transparent px-4 text-base outline-none transition-colors placeholder:text-[#a9aec0] focus:border-[#232b52]/30"
          style={{ backgroundColor: UI_COLORS.surface }}
        />
        <div className="flex justify-between gap-3 text-xs">
          <p role="status" className="font-semibold" style={{ color: UI_COLORS.accent }}>
            {check === "tooLong" ? t.villageNameTooLong.replace("{max}", String(VILLAGE_NAME_MAX)) : ""}
          </p>
          <p className="shrink-0 tabular-nums" style={{ color: check === "tooLong" ? UI_COLORS.accent : UI_COLORS.muted }}>
            {[...name.trim()].length} / {VILLAGE_NAME_MAX}
          </p>
        </div>
      </div>
      <button type="submit" className={PRIMARY_BUTTON} disabled={check !== "ok" || saving}>
        {t.villageRenameConfirm}
      </button>
    </form>
  );
}
