"use client";

// 흰 창 안에서 쓰는 언어 고르기입니다 (마을 메뉴의 언어 줄). (12.14)
// 첫 줄: 日本語 | 한국어 | English | 中文
// 「中文」을 누르거나 이미 중국어면, 바로 아래에 繁體中文 | 简体中文 줄이 나타납니다.
// 💡 메뉴는 안에서 스크롤되는 창이라, 떠 있는 작은 창 대신 아래 줄로 펼칩니다 (창 끝에서 잘리지 않게)

import { useState } from "react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { CHINESE_CHOICES, LANGUAGE_TABS, languageTab } from "@/i18n/languageChoices";
import { isChinese, type Locale } from "@/i18n/messages";

interface LanguageRowProps {
  ariaLabel: string;
  locale: Locale;
  onChange: (locale: Locale) => void;
}

export function LanguageRow({ ariaLabel, locale, onChange }: LanguageRowProps) {
  // 「中文」을 눌러 펼쳤는지 (아직 번체·간체를 고르기 전)
  const [opened, setOpened] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <SegmentedControl
        compact
        fill
        ariaLabel={ariaLabel}
        // 펼친 동안에는 「中文」 칸을 골라진 모양으로 보여 줍니다
        value={opened ? "chinese" : languageTab(locale)}
        onChange={(tab) => {
          if (tab === "chinese") {
            setOpened(true);
            return;
          }
          setOpened(false);
          onChange(tab);
        }}
        options={LANGUAGE_TABS}
      />
      {(opened || isChinese(locale)) && (
        <SegmentedControl compact fill ariaLabel="中文" value={locale} onChange={onChange} options={CHINESE_CHOICES} />
      )}
    </div>
  );
}
