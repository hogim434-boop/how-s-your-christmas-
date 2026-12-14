"use client";

// 화면 언어를 고르는 버튼 묶음입니다. "日本語 | 한국어 | English | 中文" 네 칸이 처음부터 나란히 보입니다.
// (11.27 로그인 화면 오른쪽 위에 지구본 버튼으로 시작 → 12.1 사용자 요청으로 두 칸 토글로 변경)
// 💡 왜 바꿨나요? 지구본 버튼은 지금 언어(예: 日本語)만 보여서, 한국 사람은 그게 언어 버튼인지 알기 어려웠습니다.
//    두 언어 이름을 다 보여 주면 누구나 자기 언어를 바로 찾아 누를 수 있습니다.
// (12.4 영어 추가로 세 칸이 되면서 배경 그림을 너무 가려서, 사용자 요청으로 작은 크기로 줄였습니다)
//
// 고르면 이 브라우저에 저장되어, 로그인 뒤 화면들도 같은 언어로 보입니다.
//
// 모양(tone)은 두 가지입니다.
//  - "dark":  밤하늘 배경 위 (로그인 화면) → 반투명 어두운 바탕 + 흰 글자
//  - "light": 흰 창 안 (마을 만들기 화면) → 다른 고르기 버튼들과 같은 회색 홈 모양, 작은 크기
//
// 💡 radiogroup / radio / aria-checked: 화면 읽기 도구에 "이 중 하나만 고르는 묶음"이고 무엇이 골라져 있는지 알려 줍니다

import { useContext } from "react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { LocaleContext, useMessages } from "@/i18n/LocaleContext";
import { htmlLang, LOCALE_NAMES, LOCALES, type Locale } from "@/i18n/messages";
import { saveLocale } from "@/lib/village/preferences";

/** 밤하늘 위 바탕: 밤하늘색을 살짝 비치게 (로그인 화면의 안내 상자와 같은 색) */
const GLASS = "rgba(20, 26, 54, 0.6)";

export function LanguageButton({ tone = "dark", className = "" }: { tone?: "dark" | "light"; className?: string }) {
  const t = useMessages();
  const locale = useContext(LocaleContext);

  const choose = (next: Locale) => {
    // 저장하면 saveLocale이 "언어가 바뀌었다"는 신호를 보내고, LocaleProvider가 화면을 새 언어로 다시 그립니다
    if (next !== locale) saveLocale(next);
  };

  // 흰 창 안에서는 이미 있는 고르기 부품(작은 크기)을 그대로 씁니다
  if (tone === "light") {
    return (
      <div className={className}>
        <SegmentedControl
          compact
          ariaLabel={t.language}
          value={locale}
          onChange={choose}
          // lang: 언어 이름을 그 언어의 글꼴로 보이게 합니다
          options={LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l], lang: htmlLang(l) }))}
        />
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label={t.language}
      className={`flex items-center gap-0.5 rounded-full border border-white/20 p-0.5 backdrop-blur-md ${className}`}
      style={{ backgroundColor: GLASS }}
    >
      {LOCALES.map((l) => {
        const selected = l === locale;
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={selected}
            lang={htmlLang(l)}
            onClick={() => choose(l)}
            // 「한국어」는 세 글자만 담은 작은 글꼴 조각을 먼저 씁니다 (app/layout.tsx의 koLangName, 12.8)
            style={l === "ko" ? { fontFamily: "var(--font-ko-label), var(--font-ja), var(--font-ko), var(--font-sans), sans-serif" } : undefined}
            // 배경을 덜 가리도록 작게: h-7 + 바깥 여백 p-0.5 → 전체 높이 약 32px (12.4 사용자 요청)
            // 💡 버튼이 작아진 만큼 before(보이지 않는 덧칸)로 누르는 범위를 위아래로 넓혀, 손가락으로 누르기는 그대로 편하게 둡니다
            // 고른 칸은 흰 바탕 + 남색 글자로 또렷하게, 안 고른 칸은 옅은 흰 글자
            className={
              "relative h-7 rounded-full px-2.5 text-[11.5px] font-semibold transition before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] active:scale-[0.97] " +
              (selected ? "bg-white text-[#232b52] shadow-[0_1px_4px_rgba(5,8,24,0.35)]" : "text-white/75 hover:text-white")
            }
          >
            {LOCALE_NAMES[l]}
          </button>
        );
      })}
    </div>
  );
}
