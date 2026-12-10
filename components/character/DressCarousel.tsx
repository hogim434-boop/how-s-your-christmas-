"use client";

// 캐릭터 꾸미기 화면 — E2 「회전 캐러셀」 (12.10 사용자 결정)
//
// 💡 예전 꾸미기 창은 화면을 덮는 흰 창 안에 캐릭터 미리보기 칸을 따로 두었습니다.
//    이제는 캐릭터가 "뒤의 장면"(마을: 카메라가 내 캐릭터 앞으로 다가감 / /start: 10단계 트리 앞)에 서 있고,
//    이 화면은 그 위에 고르는 버튼만 얹습니다. 고르는 순간 장면 속 캐릭터가 바로 갈아입습니다.
//
// 화면 구성 (위에서 아래로)
//  - 위 줄: 왼쪽 칸(topLeft) · 가운데 여자/남자 · 오른쪽 칸(topRight)
//  - 왼쪽 세로 막대: 색 10가지 (화면이 짧으면 캐러셀 위 가로 줄로 내려옵니다)
//  - 부위 칩: (마을에서는 맨 앞에 펫, 12.11) 머리·상의·하의·장갑·목도리·신발 (옆으로 밀어 봄)
//  - 캐러셀: 가운데 큰 동그라미가 지금 옷. 옆으로 밀어 멈추면 가운데 옷이 바로 입혀집니다 (12.10 사용자 결정)
//    옆 옷을 누르면 밀었을 때처럼 그 옷이 가운데로 미끄러져 오고, 멈추는 순간 입혀집니다 (12.10 사용자 요청)
//  - 옷 이름 · 몇 번째인지 점 · 확인 버튼
//  - 펫 탭 (12.11): 칩 줄 맨 앞, 금색으로 반짝여 옷과 다르게 보입니다. 색 막대 없음.
//    아직 팔지 않는 펫은 자물쇠 카드이고, 그 카드에 멈추면 그 자리에 그대로 머물며(되돌아가지 않음, 12.11 피드백)
//    장면 속 캐릭터 옆에 미리 보여 주고(onPreview), 확인 버튼이 「Coming soon」으로 바뀌어 눌리지 않습니다 (저장 안 됨)
//  - 칩 줄을 옆으로 넘겼으면 왼쪽 끝에 ‹ 가 생겨 누르면 앞으로 돌아갑니다 (편지지 줄과 같은 방식, 12.11)
//
// 💡 이 파일은 "고른 값"을 직접 들고 있지 않습니다(parts를 받고 onChange로 알림). 뒤의 장면이 같은 값을 그려야 하기 때문입니다.
// 💡 3D 화면 위라서 뒤를 흐리게 하는 효과(backdrop-blur)는 쓰지 않습니다 (휴대폰이 느려짐, Overlay.tsx와 같은 이유)

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { Ban, Check, ChevronLeft, Lock } from "lucide-react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useMessages } from "@/i18n/LocaleContext";
import { dressTabs, isLockedShape, pickBase, pickColor, pickShape, tabView, type DressTab } from "@/lib/character/dressState";
import { BASE_KEYS, NONE, type BaseKey } from "@/lib/character/parts";
import { UI_COLORS } from "@/lib/village/theme";
import type { CharacterParts } from "@/types/domain";
import { PartIcon } from "./PartIcon";

/**
 * 카드 그림 주소. 모양 × 색마다 뽑아 둔 그림입니다 (옷: make_chibi.py --thumbs, 머리: --hair-thumbs).
 * 예) 상의 가디건 빨강 = top_cardigan_red.webp, 단발 금발 = hair_wavy_bob_blonde.webp
 */
const thumbUrl = (tab: DressTab, shape: string, color: string) =>
  // 펫은 색이 없어 종류마다 한 장입니다 (make_pets.py --thumbs, 예: pet_dog.webp)
  tab === "pet" ? `/character/thumbs/pet_${shape}.webp` : `/character/thumbs/${tab}_${shape}_${color}.webp`;

/** 밝은 색 (이 색 위의 체크 표시는 흰색 대신 남색으로 그립니다) */
const LIGHT_COLORS = ["pink", "yellow", "sky", "cream", "blonde", "silver"];

/** 캐러셀 한 칸의 너비(px). 가운데 동그라미는 112px (짧은 화면은 92px, 아래 클래스) */
const SLOT = 96;
/** 가운데에서 한 칸 떨어진 옷의 크기 비율과 흐림 */
const SIDE_SCALE = 0.62;
const SIDE_OPACITY = 0.55;
/** 밀기를 멈춘 뒤 이만큼(ms) 조용하면 "멈췄다"고 보고 가운데 옷을 입힙니다 (scrollend가 없는 아이폰 Safari 대비) */
const SETTLE_MS = 110;
/** 칩 사이 간격(px, gap-2) */
const CHIP_GAP = 8;

interface DressCarouselProps {
  /** 지금 고르는 중인 모습 (뒤의 장면도 이 값을 그립니다) */
  parts: CharacterParts;
  /** 무언가를 고를 때마다 새 모습을 알려 줍니다 */
  onChange: (parts: CharacterParts) => void;
  /** 확인 버튼 */
  onConfirm: () => void;
  /** Esc 키를 눌렀을 때 (주면 닫기) */
  onClose?: () => void;
  /** 위 줄 왼쪽·오른쪽에 둘 것 (닫기 버튼, 뒤로 가기, 언어 버튼 등) */
  topLeft?: ReactNode;
  topRight?: ReactNode;
  /** 위 줄 바로 아래에 둘 것 (초대받은 마을 이름 등) */
  notice?: ReactNode;
  /** 확인 버튼 아래에 둘 것 (작은 안내 링크 등) */
  footer?: ReactNode;
  /** true면 맨 앞에 펫 탭을 붙입니다 */
  showPet?: boolean;
  /**
   * 아직 고를 수 없는(Coming soon) 펫에 멈췄을 때 "미리 보기용 모습"을 알립니다. 장면은 이 모습을 그리되 저장하지 않습니다.
   * 다른 칸으로 옮기거나 탭을 바꾸면 null
   */
  onPreview?: (preview: CharacterParts | null) => void;
}

export function DressCarousel({
  parts,
  onChange,
  onConfirm,
  onClose,
  topLeft,
  topRight,
  notice,
  footer,
  showPet = false,
  onPreview,
}: DressCarouselProps) {
  const t = useMessages();
  // 지금 보고 있는 부위 탭 (처음은 상의)
  const [tab, setTab] = useState<DressTab>("top");
  const view = tabView(parts, tab);
  const tabs = dressTabs(showPet);
  // 지금 멈춰 있는 「Coming soon」 칸 (없으면 null). 입히지는 않고 캐러셀만 그 자리에 머뭅니다
  const [lockedPick, setLockedPick] = useState<string | null>(null);
  // 캐러셀 가운데에 보이는 칸 = 잠긴 칸에 멈춰 있으면 그 칸, 아니면 지금 입은 것
  const shownShape = lockedPick ?? view.shape;
  // 꾸미기 화면이 닫힐 때 미리 보기를 지웁니다 (Coming soon 펫에 멈춘 채 닫거나 뒤로 가도 장면에 남지 않게)
  const previewRef = useRef(onPreview);
  useLayoutEffect(() => {
    previewRef.current = onPreview;
  });
  useEffect(() => () => previewRef.current?.(null), []);
  /** 잠긴 칸에 멈췄을 때 (null = 풀림): 장면에 미리 보기 모습을 알립니다 */
  const holdLocked = (shape: string | null) => {
    setLockedPick(shape);
    onPreview?.(shape && tab === "pet" ? { ...parts, pet: shape } : null);
  };

  // 칩 줄을 넘겼는지 (넘겼으면 왼쪽 끝에 ‹ 를 보여 줍니다. 편지지 줄과 같은 방식)
  const chipRow = useRef<HTMLDivElement>(null);
  const [chipsAtStart, setChipsAtStart] = useState(true);
  const checkChips = () => {
    const row = chipRow.current;
    if (row) setChipsAtStart(row.scrollLeft <= 2);
  };
  /** 칩 줄을 앞으로 한 화면만큼 넘깁니다 */
  const pageChipsBack = () => {
    const row = chipRow.current;
    if (!row) return;
    row.scrollBy({ left: -(row.clientWidth - CHIP_GAP * 2), behavior: "smooth" });
  };

  const partNames: Record<DressTab, string> = {
    hair: t.partHair,
    top: t.partTop,
    bottom: t.partBottom,
    gloves: t.partGloves,
    scarf: t.partScarf,
    shoes: t.partShoes,
    pet: t.partPet,
  };
  const colorNames = tab === "hair" ? t.hairColorNames : t.colorNames;
  const shapeName = (shape: string) =>
    shape === NONE ? t.partNone : tab === "pet" ? (t.petNames[shape] ?? shape) : (t.shapeNames[shape] ?? shape);
  // 펫 탭에는 색이 없어 색 막대를 아예 숨깁니다
  const hasColors = view.colors.length > 0;

  // Esc 키로 닫기 (키보드로 쓰는 사람)
  useEffect(() => {
    if (!onClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const colorButtons = (vertical: boolean) =>
    view.colors.map((option) => {
      const selected = view.color === option.key;
      return (
        <button
          key={option.key}
          type="button"
          role="radio"
          aria-checked={selected}
          aria-label={colorNames[option.key]}
          disabled={view.noColor}
          onClick={() => onChange(pickColor(parts, tab, option.key))}
          // 누르는 영역은 넉넉하게, 보이는 동그라미는 작게 (고르면 조금 커지고 흰 테두리)
          className={`flex shrink-0 items-center justify-center transition active:scale-90 ${vertical ? "h-[34px] w-11" : "h-11 min-w-0 flex-1"}`}
        >
          <span
            className={
              "flex items-center justify-center rounded-full transition-all " +
              (selected ? "size-[30px] ring-[3px] ring-white shadow-[0_2px_8px_rgba(0,0,0,0.3)]" : "size-6 ring-1 ring-black/10")
            }
            style={{ backgroundColor: option.hex }}
          >
            {selected && (
              <Check
                className="size-3.5"
                strokeWidth={3}
                style={{ color: LIGHT_COLORS.includes(option.key) ? UI_COLORS.navy : "#ffffff" }}
                aria-hidden="true"
              />
            )}
          </span>
        </button>
      );
    });
  const colorGroupProps = {
    role: "radiogroup",
    "aria-label": `${partNames[tab]} ${t.partColor}`,
    "aria-disabled": view.noColor,
  } as const;

  return (
    // 화면 전체 층. 빈 곳은 눌림을 그대로 통과시킵니다(pointer-events-none) — 버튼만 다시 눌리게 합니다
    <div className="pointer-events-none fixed inset-0 z-50 flex justify-center motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300">
      <div className="relative flex h-full w-full max-w-md flex-col">
        {/* 아래쪽만 밤하늘색으로 어둡게: 밝은 눈밭 위에서도 흰 동그라미·글자가 또렷하게 */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[min(470px,58%)]"
          style={{ background: "linear-gradient(rgba(28,35,70,0) 0%, rgba(28,35,70,0.78) 34%, rgba(28,35,70,0.9) 100%)" }}
        />

        {/* 위 줄: [왼쪽 칸] [여자/남자] [오른쪽 칸] */}
        <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="pointer-events-auto flex justify-start">{topLeft}</div>
          <div className="pointer-events-auto">
            <SegmentedControl
              compact
              ariaLabel={t.characterBase}
              value={parts.base as BaseKey}
              onChange={(base) => onChange(pickBase(parts, base))}
              options={BASE_KEYS.map((base) => ({ value: base, label: base === "girl" ? t.baseGirl : t.baseBoy }))}
            />
          </div>
          <div className="pointer-events-auto flex justify-end">{topRight}</div>
        </div>
        {notice && <div className="pointer-events-auto relative mt-3 flex justify-center px-4">{notice}</div>}

        {/* 색: 키가 큰 화면에서는 왼쪽 세로 막대 (캐릭터 옆) */}
        {hasColors && (
        <div
          {...colorGroupProps}
          className={
            "pointer-events-auto absolute left-3 top-[calc(max(0.75rem,env(safe-area-inset-top))+60px)] hidden w-12 flex-col items-center rounded-3xl bg-white/85 py-1.5 shadow-[0_6px_20px_rgba(20,26,54,0.18)] transition-opacity [@media(min-height:740px)]:flex " +
            (view.noColor ? "opacity-30" : "")
          }
        >
          {colorButtons(true)}
        </div>
        )}

        {/* 아래 묶음 */}
        <div className="relative mt-auto flex flex-col gap-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {/* 색: 짧은 화면에서는 가로 줄 */}
          {hasColors && (
          <div
            {...colorGroupProps}
            className={
              "pointer-events-auto mx-4 flex items-center rounded-full bg-white/85 px-1.5 transition-opacity [@media(min-height:740px)]:hidden " +
              (view.noColor ? "opacity-30" : "")
            }
          >
            {colorButtons(false)}
          </div>
          )}

          {/* 부위 칩: 화면에 5개 반만 들어가게 너비를 맞춰, 맨 끝 칩(신발)이 반쯤 잘려 보이도록 합니다.
              "옆으로 밀면 더 있다"는 것을 알 수 있게 (12.10 사용자 요청: 신발이 있는지 몰랐음)
              💡 칩 너비 = (줄 안쪽 너비 + 오른쪽 여백 16px − 칩 사이 5칸 40px) ÷ 5.5 → 100%는 줄 안쪽 너비(양옆 여백 뺀 것) */}
          <div className="relative">
            <div
              ref={chipRow}
              role="radiogroup"
              aria-label={t.customize}
              onScroll={checkChips}
              // py-1: 펫 칩의 금빛 그림자가 위아래로 잘리지 않게
              className="pointer-events-auto flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {tabs.map((part) => {
                const selected = tab === part;
                const pet = part === "pet";
                return (
                  <button
                    key={part}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={(e) => {
                      setTab(part);
                      holdLocked(null);
                      // 반쯤 잘린 칩을 누르면 다 보이게 살짝 밀어 줍니다
                      e.currentTarget.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
                    }}
                    // 그림 위·이름 아래로 쌓아 칩을 좁게 (가로로 놓으면 5개 반이 들어가지 않음)
                    // 펫 칩 (12.11): 옷과 다르다는 게 한눈에 보이게 금색 + 빛줄기가 가끔 훑고 지나갑니다
                    className={
                      "relative flex h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-2xl px-1 text-xs transition active:scale-95 " +
                      (pet
                        ? "font-extrabold shadow-[0_0_14px_rgba(255,206,110,0.55)] " + (selected ? "ring-2 ring-white" : "")
                        : selected
                          ? "bg-white font-extrabold"
                          : "bg-white/15 font-medium text-white")
                    }
                    style={{
                      flex: "0 0 calc((100% - 24px) / 5.5)",
                      ...(pet
                        ? {
                            background: selected
                              ? "linear-gradient(135deg, #fff4cf 0%, #ffd978 55%, #f2b544 100%)"
                              : "linear-gradient(135deg, #ffe7a3 0%, #f6c35a 55%, #df9a2f 100%)",
                            color: UI_COLORS.nightSky,
                          }
                        : selected
                          ? { color: UI_COLORS.nightSky }
                          : {}),
                    }}
                  >
                    {pet && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/75 to-transparent opacity-0 motion-safe:animate-[chip-shine_3.4s_ease-in-out_1s_infinite]"
                      />
                    )}
                    <PartIcon part={part} className="relative size-[18px] shrink-0" />
                    <span className="relative w-full truncate text-center">{partNames[part]}</span>
                  </button>
                );
              })}
            </div>
            {/* 넘긴 뒤에는 왼쪽 끝을 흐리게 + ‹ : 누르면 앞으로 돌아갑니다. 맨 앞에 오면 사라집니다 (편지지 줄과 같은 방식) */}
            {!chipsAtStart && (
              <button
                type="button"
                aria-label={t.paperRowPrev}
                onClick={pageChipsBack}
                className="pointer-events-auto absolute inset-y-0 left-0 flex w-9 items-center justify-start pl-1.5 transition active:opacity-60"
                style={{ background: "linear-gradient(to left, rgba(28,35,70,0), rgba(28,35,70,0.95) 60%)" }}
              >
                <ChevronLeft className="size-5 text-white" strokeWidth={2.6} aria-hidden="true" />
              </button>
            )}
          </div>

          <Carousel
            key={tab}
            tab={tab}
            shapes={view.shapes}
            shape={shownShape}
            color={view.color}
            label={`${partNames[tab]} ${t.partShape}`}
            shapeName={shapeName}
            onPick={(shape) => {
              if (isLockedShape(tab, shape)) {
                holdLocked(shape);
                return;
              }
              holdLocked(null);
              if (shape !== view.shape) onChange(pickShape(parts, tab, shape));
            }}
            isLocked={(shape) => isLockedShape(tab, shape)}
          />

          {/* 지금 옷 이름 + 몇 번째인지 */}
          <div className="flex flex-col items-center gap-2">
            <p aria-live="polite" className="text-base font-extrabold text-white">
              {shapeName(shownShape)}
            </p>
            {/* 짧은 화면에서는 점을 빼서 캐릭터가 보일 자리를 남깁니다 */}
            <div aria-hidden="true" className="flex gap-1.5 [@media(max-height:739px)]:hidden">
              {view.shapes.map((option) => (
                <span
                  key={option}
                  className={"h-1.5 rounded-full transition-all " + (option === shownShape ? "w-4 bg-white" : "w-1.5 bg-white/40")}
                />
              ))}
            </div>
          </div>

          <div className="pointer-events-auto px-4">
            {/* 아직 고를 수 없는 펫에 멈춰 있으면 확인 버튼이 「Coming soon」으로 바뀌고 눌리지 않습니다 (12.11) */}
            <button
              type="button"
              onClick={onConfirm}
              disabled={lockedPick !== null}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-[28px] text-base font-extrabold transition active:scale-[0.98] disabled:active:scale-100"
              style={
                lockedPick !== null
                  ? { backgroundColor: "rgba(255,255,255,0.22)", color: "#ffffff" }
                  : { backgroundColor: UI_COLORS.cream, color: UI_COLORS.nightSky }
              }
            >
              {lockedPick !== null && <Lock className="size-4" strokeWidth={2.6} aria-hidden="true" />}
              {lockedPick !== null ? t.petComingSoon : t.customizeConfirm}
            </button>
          </div>
          {footer && <div className="pointer-events-auto -mt-1 px-4">{footer}</div>}
        </div>
      </div>
    </div>
  );
}

interface CarouselProps {
  tab: DressTab;
  shapes: readonly string[];
  shape: string;
  color: string;
  label: string;
  shapeName: (shape: string) => string;
  /** 가운데에 멈춘 칸 (고를 수 없는 칸이어도 알립니다. 어떻게 할지는 부르는 쪽이 정함) */
  onPick: (shape: string) => void;
  /** 이 칸을 지금 고를 수 없는지 (Coming soon) */
  isLocked: (shape: string) => boolean;
}

/**
 * 옆으로 미는 둥근 카드 줄. 가운데 칸이 "지금 입은 옷"입니다.
 * 💡 밀 때마다 화면을 다시 그리지 않고, 카드 크기·흐림만 직접 바꿉니다 (매 장면 React를 다시 돌리면 3D가 느려짐)
 */
function Carousel({ tab, shapes, shape, color, label, shapeName, onPick, isLocked }: CarouselProps) {
  const row = useRef<HTMLDivElement>(null);
  const discs = useRef<(HTMLSpanElement | null)[]>([]);
  const settle = useRef<number | undefined>(undefined);
  const frame = useRef<number | undefined>(undefined);
  // 최신 값을 담아 둡니다 (스크롤 처리 함수가 옛 값을 보지 않게)
  const latest = useRef({ shapes, shape, onPick });
  useLayoutEffect(() => {
    latest.current = { shapes, shape, onPick };
  });

  /** 칸마다 가운데에서 얼마나 떨어졌는지에 따라 크기·흐림을 바꿉니다 */
  const paint = useCallback(() => {
    frame.current = undefined;
    const el = row.current;
    if (!el) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    discs.current.forEach((disc, i) => {
      if (!disc) return;
      const d = Math.min(2, Math.abs(SLOT * i + SLOT / 2 + sidePad(el) - center) / SLOT);
      const scale = d <= 1 ? 1 - (1 - SIDE_SCALE) * d : SIDE_SCALE - 0.14 * (d - 1);
      const opacity = d <= 1 ? 1 - (1 - SIDE_OPACITY) * d : SIDE_OPACITY - 0.2 * (d - 1);
      disc.style.transform = `scale(${scale.toFixed(3)})`;
      disc.style.opacity = opacity.toFixed(3);
    });
  }, []);

  /** 지금 가운데에 가장 가까운 칸 번호 */
  const centerIndex = () => {
    const el = row.current;
    if (!el) return 0;
    const i = Math.round(el.scrollLeft / SLOT);
    return Math.max(0, Math.min(latest.current.shapes.length - 1, i));
  };

  /** 밀기가 멈추면 가운데 옷을 입힙니다 (Coming soon 칸이면 부르는 쪽이 입히지 않고 그 자리에 머물게 합니다) */
  const onSettle = () => {
    const { shapes: list, shape: current, onPick: pick } = latest.current;
    const next = list[centerIndex()];
    if (!next || next === current) return;
    pick(next);
  };

  const onScroll = () => {
    if (frame.current === undefined) frame.current = requestAnimationFrame(paint);
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(onSettle, SETTLE_MS);
  };

  /** 이 칸을 가운데로 가져옵니다 */
  const scrollToIndex = (i: number, smooth: boolean) => {
    row.current?.scrollTo({ left: i * SLOT, behavior: smooth ? "smooth" : "instant" });
  };

  // 처음 열 때·바깥에서 옷이 바뀔 때(여자/남자 바꾸기 등): 지금 옷이 가운데 오게 바로 옮깁니다
  const index = Math.max(0, shapes.indexOf(shape));
  useLayoutEffect(() => {
    if (centerIndex() !== index) scrollToIndex(index, false);
    paint();
  }, [index, paint]);

  useEffect(
    () => () => {
      window.clearTimeout(settle.current);
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    },
    [],
  );

  // 키보드: 좌우 화살표로 옷 넘기기 (누를 때처럼 미끄러져 넘어가고, 멈추면 입혀집니다)
  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = Math.max(0, Math.min(shapes.length - 1, centerIndex() + (e.key === "ArrowRight" ? 1 : -1)));
    scrollToIndex(next, true);
  };

  return (
    <div
      ref={row}
      role="radiogroup"
      aria-label={label}
      onScroll={onScroll}
      onKeyDown={onKeyDown}
      // 칸마다 딱 멈추는 가로 줄. 양옆 여백(sidePad)만큼 비워 첫 칸·끝 칸도 가운데에 올 수 있게 합니다
      className="pointer-events-auto flex h-[132px] snap-x [@media(max-height:739px)]:h-[108px] snap-mandatory items-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ paddingInline: `calc(50% - ${SLOT / 2}px)` }}
    >
      {shapes.map((option, i) => {
        const selected = option === shape;
        const locked = isLocked(option);
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={shapeName(option)}
            aria-disabled={locked || undefined}
            tabIndex={selected ? 0 : -1}
            onClick={() => {
              // 누르면 그 칸을 가운데로 미끄러지게 굴려 옵니다. 입히는 것은 멈춘 순간(onSettle) — 밀었을 때와 똑같이
              // 💡 누르자마자 입히면 "지금 옷"이 먼저 바뀌어 줄이 그 자리로 순간 이동해 버립니다 (12.10 피드백)
              scrollToIndex(i, true);
            }}
            className="flex h-full shrink-0 snap-center items-center justify-center"
            style={{ width: SLOT }}
          >
            <span
              ref={(el) => {
                discs.current[i] = el;
              }}
              className="relative flex size-[112px] shrink-0 items-center justify-center rounded-full transition-[background-color,box-shadow] duration-200 [@media(max-height:739px)]:size-[92px]"
              style={{
                backgroundColor: selected ? "#ffffff" : "rgba(255,255,255,0.6)",
                boxShadow: selected ? "0 0 0 4px #ffd78a, 0 12px 30px rgba(0,0,0,0.3)" : "none",
              }}
            >
              {option === NONE ? (
                <Ban className="size-10" style={{ color: "#9aa0b4" }} aria-hidden="true" />
              ) : (
                // 작은 그림이라 Next의 이미지 최적화를 거치지 않고 그대로 씁니다
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={thumbUrl(tab, option, color)}
                  alt=""
                  width={84}
                  height={84}
                  draggable={false}
                  // Coming soon 펫은 흐리게 (색은 남겨 어떤 펫인지는 보이게)
                  className={"size-[84px] [@media(max-height:739px)]:size-[68px]" + (locked ? " opacity-45 saturate-50" : "")}
                />
              )}
              {locked && (
                <span
                  className="absolute bottom-1.5 right-1.5 flex size-7 items-center justify-center rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.25)]"
                  style={{ backgroundColor: UI_COLORS.navy }}
                  aria-hidden="true"
                >
                  <Lock className="size-3.5 text-white" strokeWidth={2.6} />
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** 줄 양옆 여백(px): 칸 하나가 줄 가운데에 오도록 (paddingInline과 같은 값) */
function sidePad(el: HTMLElement) {
  return el.clientWidth / 2 - SLOT / 2;
}
