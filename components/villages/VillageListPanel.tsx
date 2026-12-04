"use client";

// 마을 목록 창 안의 내용입니다. (F017 마을 목록·전환, 로드맵 Task 017)
//
// 12.2 D안 "넘겨 보는 카드": 큰 카드 한 장씩 옆으로 넘겨 봅니다. (11.28의 세로 목록을 바꿈)
//   - 맨 앞: 지금 있는 마을 (목록이 이미 맨 앞에 두도록 정렬되어 옴) → 창을 열면 바로 보입니다
//   - 그다음: 다른 마을들, 맨 끝: "새 마을 만들기" 카드
//   - 양옆에 이웃 카드가 살짝 보여서 "옆으로 넘길 수 있다"는 걸 알려 줍니다
//   - 아래: 점 표시 + 보고 있는 카드에 따라 바뀌는 버튼 (지금 마을 / 이 마을로 가기 / 새 마을 만들기)
//   - 그 아래: 보고 있는 마을을 지우는 작은 빨간 글자 버튼 (12.4 사용자 요청: 마을 목록에서 삭제)
//
// 12.2 다듬기 (사용자 요청: 더 세련되고 현대적으로)
//   - 가운데 카드만 또렷하게: 옆 카드는 살짝 작고 흐리게, 넘기면 부드럽게 커집니다
//   - "카드 안의 카드": 그림을 카드 안쪽에 둥글게 한 겹 넣고, 진한 테두리 대신 부드러운 그림자
//   - 그림 위에 반투명 유리 배지 ("지금 여기"·마을 종류)
//   - 알약 모양 아래 버튼 + 아이콘
//
// 💡 넘기기는 라이브러리 없이 CSS scroll-snap으로 합니다.
//    가로로 스크롤하다 손을 떼면 카드가 가운데에 "착" 붙는 브라우저 기본 기능입니다.
//
// 이 부품은 "보여 주기"만 합니다. 목록을 불러오고 이동하는 일은 부르는 쪽(VillageView)이 합니다.

import { useCallback, useRef, useState } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Plus, Trash2, Users } from "lucide-react";
import { useMessages } from "@/i18n/LocaleContext";
import { countText } from "@/i18n/messages";
import { UI_COLORS } from "@/lib/village/theme";
import { slideIndexFromScroll } from "@/lib/villages/carousel";
import type { VillageListItem } from "@/lib/villages/list";
import { VillageThumb } from "./VillageThumb";

interface VillageListPanelProps {
  /** 보여 줄 마을들. 아직 불러오는 중이거나 실패했으면 null */
  items: VillageListItem[] | null;
  /** 불러오는 중 / 다 불러옴 / 실패 */
  status: "loading" | "ready" | "error";
  /** 마을 카드(또는 아래 버튼)를 눌렀을 때 */
  onSelect: (id: string) => void;
  /** "다시 시도"를 눌렀을 때 */
  onRetry: () => void;
  /** "이 마을 삭제"를 눌렀을 때 (바로 지우지 않고 확인 창을 엽니다). 없으면 버튼을 숨깁니다 (연습용 마을) */
  onDelete?: (village: VillageListItem) => void;
}

/** 새 마을을 만드는 화면 주소 */
const NEW_VILLAGE_HREF = "/villages/new";
/** 카드 사이 간격(px). 아래 gap-2(8px)와 같은 값이어야 넘긴 위치 계산이 맞습니다 */
const SLIDE_GAP = 8;

/** 카드 겉모양: 흰 바탕 + 아주 옅은 테두리 + 아래로 퍼지는 부드러운 그림자 */
const CARD =
  "block w-full rounded-[28px] bg-white p-2 text-left ring-1 ring-black/[0.04] shadow-[0_14px_34px_-14px_rgba(20,26,54,0.35)]";
/** 넘기는 줄: 창의 좌우 여백(px-5)만큼 바깥으로 넓히고(-mx-5), 안쪽 여백(px-8)으로 이웃 카드가 살짝 보이게 합니다 */
const TRACK = "no-scrollbar -mx-5 flex snap-x snap-mandatory gap-2 overflow-x-auto px-8 pb-10 pt-2 outline-none";
/** 카드 한 장: 줄 안쪽 너비를 꽉 채우고, 넘기다 멈추면 가운데에 붙습니다.
 *  가운데가 아닌 카드는 살짝 작고 흐리게 (motion-safe: "움직임 줄이기"를 켠 사람에게는 움직이지 않고 바로 바뀝니다) */
const SLIDE = "w-full shrink-0 snap-center motion-safe:transition-[transform,opacity] motion-safe:duration-300 motion-safe:ease-out";
const SLIDE_IDLE = "scale-[0.92] opacity-55";
/** 그림 위에 뜨는 반투명 유리 배지 */
const GLASS = "rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold backdrop-blur-md";

/** 사용자가 "움직임 줄이기"를 켰으면 부드러운 이동 대신 바로 이동합니다 */
function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

export function VillageListPanel({ items, status, onSelect, onRetry, onDelete }: VillageListPanelProps) {
  const t = useMessages();
  const trackRef = useRef<HTMLUListElement>(null);
  /** 지금 가운데에 있는 카드 번호 (0부터) */
  const [index, setIndex] = useState(0);

  /** 카드 한 장이 차지하는 너비(카드 + 간격). 화면이 그려지기 전이면 0
   *  💡 offsetWidth는 확대·축소(scale) 효과와 상관없는 원래 너비라서, 옆 카드가 작아져 있어도 계산이 틀어지지 않습니다 */
  const slideWidth = useCallback(() => {
    const first = trackRef.current?.firstElementChild as HTMLElement | null | undefined;
    return first ? first.offsetWidth + SLIDE_GAP : 0;
  }, []);

  const count = (items?.length ?? 0) + 1; // 마을들 + "새 마을 만들기" 카드

  // 스크롤할 때마다 지금 카드 번호를 다시 구합니다 (같은 번호면 React가 다시 그리지 않습니다)
  const handleScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setIndex(slideIndexFromScroll(track.scrollLeft, slideWidth(), count));
  }, [slideWidth, count]);

  /** i번째 카드로 넘깁니다 (점·화살표 버튼) */
  const goTo = useCallback(
    (i: number) => {
      const track = trackRef.current;
      if (!track) return;
      const next = Math.min(count - 1, Math.max(0, i));
      track.scrollTo({ left: next * slideWidth(), behavior: scrollBehavior() });
    },
    [count, slideWidth],
  );

  if (status === "error") {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <p className="text-sm" style={{ color: UI_COLORS.muted }}>
          {t.villageListError}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 rounded-full px-5 text-sm font-semibold transition active:scale-95"
          style={{ backgroundColor: UI_COLORS.navy, color: UI_COLORS.cream }}
        >
          {t.villageRetry}
        </button>
      </div>
    );
  }

  if (status === "loading" || !items) {
    return (
      // 불러오는 동안: 큰 카드 모양의 옅은 자리 표시 (갑자기 내용이 튀어나오지 않게 자리를 잡아 둡니다)
      <div className="flex flex-col gap-5 px-3 pt-2" role="status" aria-label={t.villages}>
        <div className={`${CARD} animate-pulse`}>
          <div className="aspect-[16/10] w-full rounded-[20px]" style={{ backgroundColor: UI_COLORS.surface }} />
          <div className="flex flex-col gap-2.5 px-3 pb-3 pt-4">
            <div className="h-5 w-1/2 rounded-full" style={{ backgroundColor: UI_COLORS.surface }} />
            <div className="h-3 w-2/3 rounded-full" style={{ backgroundColor: UI_COLORS.surface }} />
            <div className="h-1.5 w-full rounded-full" style={{ backgroundColor: UI_COLORS.surface }} />
          </div>
        </div>
        <div className="h-14 rounded-full" style={{ backgroundColor: UI_COLORS.surface }} />
      </div>
    );
  }

  // 지금 보고 있는 카드가 마을이면 그 마을, "새 마을" 카드면 null
  const active: VillageListItem | null = items[index] ?? null;
  const position = (i: number) => t.villageSlideOf.replace("{i}", String(i + 1)).replace("{n}", String(count));

  return (
    <div className="flex flex-col gap-1">
      {/* 몇 번째 카드인지: 눈에는 점 표시로 충분하므로 화면 읽기 도구에만 읽어 줍니다 */}
      <p className="sr-only" aria-live="polite">
        {position(index)}
      </p>

      <div className="relative">
        {/* 넘기는 줄. tabIndex: 키보드 사용자는 이 줄에 들어와 ← → 키로 넘깁니다 */}
        <ul
          ref={trackRef}
          onScroll={handleScroll}
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label={t.villages}
          className={TRACK}
        >
          {items.map((village, i) => {
            const kindName = village.kind === "couple" ? t.kindCouple : t.kindFriends;
            // 친구 마을은 "지금 인원 / 정원"을 함께 보여 줍니다 (커플 마을은 언제나 2명이라 인원만)
            const residents =
              village.kind === "friends"
                ? t.villageResidentCapacity.replace("{n}", String(village.residentCount)).replace("{c}", String(village.capacity))
                : countText(t.villageResidentCount, village.residentCount);
            return (
              <li key={village.id} className={`${SLIDE} ${i === index ? "" : SLIDE_IDLE}`}>
                <button
                  type="button"
                  onClick={() => onSelect(village.id)}
                  // 화면 읽기 도구에는 "마을 이름, 종류, 진행률, 몇 번째"를 한 문장으로 읽어 줍니다
                  aria-label={`${village.name}, ${kindName}, ${village.percent}%${village.isCurrent ? `, ${t.villageCurrent}` : ""}, ${position(i)}`}
                  aria-current={village.isCurrent ? "true" : undefined}
                  className={`${CARD} transition active:scale-[0.98]`}
                >
                  {/* 위: 마을 그림 (카드 안쪽에 둥글게 한 겹) */}
                  <span className="relative block aspect-[16/10] w-full overflow-hidden rounded-[20px]">
                    <VillageThumb
                      id={village.id}
                      kind={village.kind}
                      residentCount={village.residentCount}
                      level={village.level}
                      className="absolute inset-0 size-full"
                    />
                    {/* 그림 위 유리 배지: 왼쪽 "지금 여기"(초록 점), 오른쪽 마을 종류 */}
                    {village.isCurrent && (
                      <span className={`absolute left-3 top-3 flex items-center gap-1.5 ${GLASS}`} style={{ color: UI_COLORS.navy }}>
                        <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                        {t.villageCurrent}
                      </span>
                    )}
                    <span className={`absolute right-3 top-3 ${GLASS}`} style={{ color: UI_COLORS.navy }}>
                      {kindName}
                    </span>
                  </span>

                  {/* 아래: 설명 */}
                  <span className="flex flex-col gap-3 px-3 pb-3 pt-4" style={{ color: UI_COLORS.navy }}>
                    <span className="flex flex-col gap-1">
                      {/* min-w-0 + truncate: 이름이 길면 칸을 넘지 않고 …으로 줄입니다 */}
                      <span className="truncate text-[22px] font-extrabold leading-tight tracking-[-0.02em]">{village.name}</span>
                      <span className="flex min-w-0 items-center gap-1.5 text-xs" style={{ color: UI_COLORS.muted }}>
                        <Users className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="shrink-0">{residents}</span>
                        {village.myNickname && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="min-w-0 truncate">{t.villageMyName.replace("{name}", village.myNickname)}</span>
                          </>
                        )}
                      </span>
                    </span>

                    {/* 진행률: 위에 "트리 장식 단계"와 큰 숫자, 아래에 얇은 막대 */}
                    <span className="flex flex-col gap-2">
                      <span className="flex items-end justify-between gap-2">
                        <span className="text-xs" style={{ color: UI_COLORS.muted }}>
                          {t.villageDecorLevel.replace("{l}", String(village.level))}
                        </span>
                        <span className="text-lg font-extrabold leading-none tabular-nums tracking-tight">
                          {village.percent}
                          <span className="ml-0.5 text-xs font-bold">%</span>
                        </span>
                      </span>
                      <span className="block h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: UI_COLORS.surface }}>
                        <span className="block h-full rounded-full" style={{ width: `${village.percent}%`, backgroundColor: UI_COLORS.accent }} />
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}

          {/* 맨 끝: 새 마을 만들기 (같은 카드 틀 안에 점선 칸) */}
          <li className={`${SLIDE} ${index === count - 1 ? "" : SLIDE_IDLE}`}>
            {/* 일반 <a> 태그: 마을 화면(3D)을 완전히 떠나 새 화면을 여는 이동입니다 */}
            <a
              href={NEW_VILLAGE_HREF}
              aria-label={`${t.villageNew}, ${position(items.length)}`}
              className={`${CARD} h-full transition active:scale-[0.98]`}
            >
              <span
                className="flex h-full min-h-[300px] flex-col items-center justify-center gap-3 rounded-[20px] border-2 border-dashed text-sm font-bold"
                style={{ borderColor: "#d6d9e4", color: UI_COLORS.muted }}
              >
                <span className="flex size-14 items-center justify-center rounded-full" style={{ backgroundColor: UI_COLORS.surface }}>
                  <Plus className="size-6" aria-hidden="true" />
                </span>
                {t.villageNew}
              </span>
            </a>
          </li>
        </ul>

        {/* 컴퓨터 화면에서만: 양옆 화살표 (마우스로는 옆으로 밀기 어려워서) */}
        <button
          type="button"
          onClick={() => goTo(index - 1)}
          disabled={index === 0}
          aria-label={t.villagePrev}
          className="absolute -left-3 top-[30%] hidden size-11 items-center justify-center rounded-full bg-white/90 shadow-md backdrop-blur transition disabled:opacity-0 sm:flex"
          style={{ color: UI_COLORS.navy }}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => goTo(index + 1)}
          disabled={index === count - 1}
          aria-label={t.villageNext}
          className="absolute -right-3 top-[30%] hidden size-11 items-center justify-center rounded-full bg-white/90 shadow-md backdrop-blur transition disabled:opacity-0 sm:flex"
          style={{ color: UI_COLORS.navy }}
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>

      {/* 점 표시: 지금 카드는 길쭉한 알약, 나머지는 작은 점. 누르는 영역은 넉넉하게(높이 44px) 둡니다 */}
      <div className="-mt-6 flex justify-center">
        {Array.from({ length: count }, (_, i) => {
          const on = i === index;
          return (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={t.villageGoToSlide.replace("{i}", String(i + 1))}
              aria-current={on ? "true" : undefined}
              className="flex h-11 items-center justify-center px-1"
            >
              <span
                className={`block h-1.5 rounded-full motion-safe:transition-all motion-safe:duration-300 ${on ? "w-5" : "w-1.5"}`}
                style={{ backgroundColor: on ? UI_COLORS.navy : "#cfd3df" }}
              />
            </button>
          );
        })}
      </div>

      {/* 아래 버튼: 보고 있는 카드에 따라 바뀝니다 (알약 모양) */}
      {active === null ? (
        <a
          href={NEW_VILLAGE_HREF}
          className="mt-1 flex h-14 items-center justify-center gap-2 rounded-full text-[15px] font-bold transition active:scale-[0.98]"
          style={{ backgroundColor: UI_COLORS.navy, color: UI_COLORS.cream }}
        >
          <Plus className="size-4" aria-hidden="true" />
          {t.villageNew}
        </a>
      ) : active.isCurrent ? (
        <button
          type="button"
          // 지금 마을이면 부르는 쪽(selectVillage)이 창만 닫습니다
          onClick={() => onSelect(active.id)}
          className="mt-1 flex h-14 items-center justify-center gap-2 rounded-full text-[15px] font-bold transition active:scale-[0.98]"
          style={{ backgroundColor: UI_COLORS.surface, color: UI_COLORS.muted }}
        >
          <Check className="size-4" strokeWidth={2.75} aria-hidden="true" />
          {t.villageStayingHere}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onSelect(active.id)}
          className="mt-1 flex h-14 items-center justify-center gap-2 rounded-full text-[15px] font-bold shadow-[0_10px_24px_-10px_rgba(35,43,82,0.6)] transition active:scale-[0.98]"
          style={{ backgroundColor: UI_COLORS.navy, color: UI_COLORS.cream }}
        >
          {t.villageGoHere}
          <ArrowRight className="size-4" strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}

      {/* 보고 있는 마을 삭제 (12.4): 실수로 누르지 않게 작은 빨간 글자로 둡니다. 누르면 "허락을 받았나요?" 확인 창이 뜹니다 */}
      {active !== null && onDelete && (
        <button
          type="button"
          onClick={() => onDelete(active)}
          className="mx-auto mt-1 flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition active:bg-black/5"
          style={{ color: "#d64545" }}
        >
          <Trash2 className="size-4" aria-hidden="true" />
          {t.villageDelete}
        </button>
      )}
    </div>
  );
}
