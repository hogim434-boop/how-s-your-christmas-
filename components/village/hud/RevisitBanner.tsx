"use client";

// 마을에 "다시 들어왔을 때" 위쪽에 뜨는 배너입니다. (로드맵 Task 020, F014)
// 예: "새로운 장식이 달렸어요 · 눈송이·쿠키" / "지금 편지를 확인할 수 있어요!"
//
// 💡 LevelUpEffect(작은 폭죽 + "40% 달성!")와 무엇이 다른가요?
//    - LevelUpEffect: 마을에 "들어와 있는 동안" 단계가 오른 그 순간을 축하합니다
//    - 이 배너: "없는 동안" 달라진 것을 다시 들어왔을 때 알려 줍니다 (LINE·카카오톡 메시지 알림을 보류한 대신)
//
// 💡 모양: 남색 알약. 왼쪽(아이콘 + 글자)을 누르면 해당 화면이 열리고, 오른쪽 X를 누르면 닫힙니다.
//    가만히 두어도 8초 뒤 스스로 사라집니다. (11.29 미팅 결정에 따라 흰 말풍선 모양은 쓰지 않습니다)
//    HTML로만 그려서 3D 장면의 그리기 부담을 늘리지 않습니다.

import { useEffect } from "react";
import { House, Mail, Sparkles, X } from "lucide-react";
import { UI_COLORS } from "@/lib/village/theme";

interface RevisitBannerProps {
  /** 아이콘 종류: 새 장식(반짝임) / 편지(봉투) / 내 집 레벨 업(집, 12.4) */
  icon: "ornament" | "letter" | "house";
  /** 큰 글자. 예: "새로운 장식이 달렸어요" */
  text: string;
  /** 작은 글자(없어도 됨). 예: 새 장식 이름 */
  detail?: string;
  /** 닫기 버튼을 화면 읽기 도구가 읽을 때의 이름 */
  closeLabel: string;
  /** 배너를 눌렀을 때 (게이지 창이나 편지함 열기) */
  onOpen: () => void;
  /** X를 눌렀거나 시간이 다 됐을 때 */
  onClose: () => void;
}

/** 가만히 두면 사라지는 시간(ms) */
const SHOW_MS = 8000;

export function RevisitBanner({ icon, text, detail, closeLabel, onOpen, onClose }: RevisitBannerProps) {
  // 화면에 나타난 때부터 시간을 잽니다. (다른 창에 가려져 있는 동안에는 이 부품이 그려지지 않으므로 시간이 가지 않습니다)
  useEffect(() => {
    const timer = setTimeout(onClose, SHOW_MS);
    return () => clearTimeout(timer);
  }, [onClose]);

  const Icon = icon === "letter" ? Mail : icon === "house" ? House : Sparkles;
  return (
    // role="status": 화면 읽기 도구가 내용을 읽어 줍니다
    // pointer-events-auto: 바깥 HUD 층은 터치를 3D로 흘려보내지만, 이 배너는 직접 누를 수 있어야 합니다
    <div
      role="status"
      className="pointer-events-auto mx-auto flex max-w-full items-center rounded-full pl-1 pr-1 text-white shadow-[0_8px_24px_rgba(20,26,54,0.3)] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2 motion-safe:duration-300"
      style={{ backgroundColor: `${UI_COLORS.navy}f2` }}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-full py-1.5 pl-3 pr-2 text-left transition-opacity active:opacity-70"
      >
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: icon === "letter" ? UI_COLORS.accent : "#e9b53c", color: icon === "letter" ? "#ffffff" : UI_COLORS.navy }}
          aria-hidden="true"
        >
          <Icon size={16} strokeWidth={2.4} />
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="text-sm font-bold">{text}</span>
          {/* truncate: 장식 이름이 길면 한 줄에서 "…"로 줄입니다 */}
          {detail && <span className="truncate text-xs font-medium opacity-75">{detail}</span>}
        </span>
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full opacity-70 transition-opacity active:opacity-40"
      >
        <X size={16} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </div>
  );
}
