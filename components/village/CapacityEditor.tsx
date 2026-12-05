"use client";

// 정원 조절 창의 내용입니다. 메뉴의 "정원 3 / 10명" 줄을 누르면 열립니다. (12.4 사용자 결정)
//
//      몇 명이 함께하나요?
//      [ − ]   10   [ + ]
//    트리 완성까지 필요한 편지: 90통   ← 숫자를 바꾸면 바로 바뀝니다
//    지금 들어온 사람: 3명
//    정원 모두가 서로에게 편지를 한 통씩 보내면 트리가 완성돼요
//    (바꾸면) 트리가 더 빨리 완성돼요 / 완성이 멀어지고, 달린 장식이 조금 빠질 수 있어요
//           [ 저장하기 ]
//
// 💡 12.4 사용자 요청 "사람들이 최대한 안 헷갈리게": "진행률" 같은 추상적인 말 대신
//    눈에 보이는 숫자(편지 몇 통)로 보여 줍니다. 정원을 바꾸면 필요한 편지 수가 바로 바뀝니다.
// 💡 첫 초대 모드(next를 넘길 때): 처음 「초대」를 누르면 이 창이 먼저 뜹니다.
//    버튼은 「다음: 친구 초대하기」이고, 숫자를 안 바꿔도 누를 수 있습니다(바꿨으면 저장한 뒤 넘어감).
//    12.4 사용자 요청 "최대한 가볍게": 이 모드에서는 질문·숫자·짧은 안심 문구·버튼만 보여 줍니다
//    (편지 수·인원·설명·경고는 메뉴에서 열었을 때만)
//
// 💡 마을을 만든 사람만 바꿀 수 있습니다. 다른 주민에게는 숫자만 보이고 −/＋·저장 버튼이 없습니다.
// 💡 고를 수 있는 범위와 규칙은 lib/villages/capacity.ts에 있습니다 (지금 주민 수(최소 3) ~ 30명)

import { useState } from "react";
import { Minus, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { PRIMARY_BUTTON } from "@/components/ui/styles";
import { requiredCount } from "@/lib/decor/progress";
import { capacityChange } from "@/lib/villages/capacity";
import { UI_COLORS } from "@/lib/village/theme";
import { Sentences } from "@/components/ui/Sentences";

interface CapacityEditorProps {
  /** 지금 정원 */
  capacity: number;
  /** 지금 주민 수 */
  residentCount: number;
  /** 고를 수 있는 범위 (capacityRange 결과) */
  range: { min: number; max: number };
  /** 내가 바꿀 수 있는지 (마을을 만든 사람인지) */
  canEdit: boolean;
  labels: {
    title: string;
    /** 필요한 편지 수 ({n}) */
    letters: string;
    /** 편지 수 값 ({n}, 예: "30통") */
    lettersValue: string;
    /** 사람 수 값 ({n}, 예: "6명") */
    peopleValue: string;
    unit: string;
    minus: string;
    plus: string;
    residents: string;
    explain: string;
    whenDown: string;
    whenUp: string;
    minHint: string;
    creatorOnly: string;
    save: string;
  };
  /** 저장을 누르면 부릅니다. 성공하면 true */
  onSave: (capacity: number) => Promise<boolean>;
  /** 첫 초대 모드: 버튼 이름·안심 문구와, 저장(또는 그대로) 뒤 부를 함수 (초대 창 열기) */
  next?: { label: string; hint: string; onNext: () => void };
}

export function CapacityEditor({
  capacity,
  residentCount,
  range,
  canEdit,
  labels,
  onSave,
  next,
}: CapacityEditorProps) {
  // 고르는 중인 정원. 지금 정원이 범위 밖이면(예: 주민이 늘어 정원보다 많음) 범위 안으로 맞춰서 시작합니다
  const [value, setValue] = useState(() =>
    Math.min(range.max, Math.max(range.min, capacity)),
  );
  // 저장 요청을 보내는 중인지 (보내는 동안 버튼을 잠가 두 번 보내지 않게)
  const [saving, setSaving] = useState(false);
  const change = capacityChange(capacity, value);

  const step = (delta: number) =>
    setValue((v) => Math.min(range.max, Math.max(range.min, v + delta)));
  const handleSave = async () => {
    if (saving) return;
    // 첫 초대 모드에서 숫자를 그대로 두었으면 저장 없이 바로 다음(초대 창)으로
    if (change === "same") {
      next?.onNext();
      return;
    }
    setSaving(true);
    const ok = await onSave(value);
    setSaving(false);
    if (ok) next?.onNext();
  };

  return (
    <div
      className="flex flex-col items-center gap-3 text-center"
      style={{ color: UI_COLORS.navy }}
    >
      <p className="text-base font-bold">{labels.title}</p>

      {/* −/숫자/＋: 만든 사람만 버튼이 보입니다 */}
      <div className="flex items-center gap-3">
        {canEdit && (
          <button
            type="button"
            onClick={() => step(-1)}
            disabled={value <= range.min}
            aria-label={labels.minus}
            className="flex size-12 items-center justify-center rounded-2xl transition active:scale-90 disabled:opacity-35"
            style={{ backgroundColor: UI_COLORS.surface }}
          >
            <Minus className="size-5" aria-hidden="true" />
          </button>
        )}
        {/* aria-live: 숫자가 바뀌면 화면 읽기 도구가 읽어 줍니다 */}
        <p
          aria-live="polite"
          className="flex min-w-24 items-baseline justify-center gap-1"
        >
          <span className="text-4xl font-black tabular-nums">{value}</span>
          <span
            className="text-sm font-semibold"
            style={{ color: UI_COLORS.muted }}
          >
            {labels.unit}
          </span>
        </p>
        {canEdit && (
          <button
            type="button"
            onClick={() => step(1)}
            disabled={value >= range.max}
            aria-label={labels.plus}
            className="flex size-12 items-center justify-center rounded-2xl transition active:scale-90 disabled:opacity-35"
            style={{ backgroundColor: UI_COLORS.surface }}
          >
            <Plus className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* 고를 수 있는 범위: 숫자 바로 아래에 작게 (만든 사람만) */}
      {canEdit && !next && (
        <p className="-mt-1 text-xs" style={{ color: UI_COLORS.muted }}>
          {labels.minHint.replace("{n}", String(range.min))}
        </p>
      )}

      {/* 첫 초대 모드에서는 여기까지만: 짧은 안심 문구 + 다음 버튼 */}
      {canEdit && next ? (
        <>
          <p
            className="text-pretty text-sm [&:lang(ko)]:break-keep"
            style={{ color: UI_COLORS.muted }}
          >
            <Sentences text={next.hint} />
          </p>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className={PRIMARY_BUTTON}
          >
            {next.label}
          </button>
        </>
      ) : (
        <>
          {/* 정보 카드: 이름은 왼쪽, 숫자는 오른쪽 (12.4 사용자 요청 "가독성") */}
          <dl
            className="mt-1 flex w-full flex-col gap-2.5 rounded-2xl px-4 py-3.5 text-left"
            style={{ backgroundColor: UI_COLORS.surface }}
          >
            <div className="flex items-center justify-between gap-3">
              <dt className="text-sm" style={{ color: UI_COLORS.muted }}>
                {labels.residents}
              </dt>
              <dd className="text-sm font-bold tabular-nums">
                {labels.peopleValue.replace("{n}", String(residentCount))}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-sm" style={{ color: UI_COLORS.muted }}>
                {labels.letters}
              </dt>
              {/* 고른 정원으로 트리를 완성하려면 편지가 몇 통 필요한지 (정원 × (정원 - 1), lib/decor/progress.ts) */}
              <dd className="text-lg font-black tabular-nums">
                {labels.lettersValue.replace(
                  "{n}",
                  String(requiredCount("friends", residentCount, value)),
                )}
              </dd>
            </div>
          </dl>
          {/* 💡 break-keep: 한국어는 낱말 중간에서 줄이 바뀌지 않게 (일본어는 띄어쓰기가 없어 한국어 화면에만) */}
          <p
            className="w-full text-pretty text-left text-xs leading-relaxed [&:lang(ko)]:break-keep"
            style={{ color: UI_COLORS.muted }}
          >
            {labels.explain}
          </p>

          {canEdit ? (
            <>
              {/* 바꿨을 때만: 트리가 어떻게 되는지 미리 알려 줍니다 (자리는 늘 비워 두어 버튼이 들썩이지 않게) */}
              <div className="flex min-h-9 items-center">
                {change !== "same" && (
                  <p
                    className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor:
                        change === "down"
                          ? "#3f9d6314"
                          : `${UI_COLORS.accent}14`,
                      color: change === "down" ? "#2f7d4c" : UI_COLORS.accent,
                    }}
                  >
                    {change === "down" ? (
                      <TrendingUp
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <TrendingDown
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-pretty [&:lang(ko)]:break-keep">
                      {change === "down" ? labels.whenDown : labels.whenUp}
                    </span>
                  </p>
                )}
              </div>
              {/* 메뉴에서 열었을 때: 숫자를 바꿔야 누를 수 있습니다 */}
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || change === "same"}
                className={PRIMARY_BUTTON}
              >
                {labels.save}
              </button>
            </>
          ) : (
            <p
              className="text-xs font-semibold"
              style={{ color: UI_COLORS.muted }}
            >
              {labels.creatorOnly}
            </p>
          )}
        </>
      )}
    </div>
  );
}
