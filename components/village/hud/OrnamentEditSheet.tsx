"use client";

// 장식 바꾸기 창: 트리의 장식을 누르면 화면 아래에 뜹니다. (Task 027)
// 11.30 사용자 결정: 시안 C "작은 도크" + 고르기는 "회전판"
//
//  - 창이 작고 뒤를 어둡게 덮지 않아서 트리가 계속 보입니다.
//    고르는 동안 트리의 그 장식이 바로 바뀌어 보이고(미리 보기), 바꾸지 않고 닫으면 원래대로 돌아갑니다.
//  - 창이 열린 채로 트리의 다른 장식을 누르면 그 장식으로 넘어갑니다.
//  - 회전판: 옆으로 밀면 가운데 받침에 멈춘 것이 바로 골라집니다. 눌러도 골라지고, 누른 것이 가운데로 옵니다.
//  - 탭: 모양 · 색 · 무늬 · 꾸미기 · 마무리. 무늬부터는 마을 진행률 50·80·100%에 하나씩 열립니다.
//    아직 열리지 않은 탭은 자물쇠가 붙고, 누르면 언제 열리는지 알려 줍니다.
//  - 누가 바꿨는지는 저장하지도, 보여 주지도 않습니다.
//
// 💡 장식 그림은 3D 화면(Canvas)을 띄우지 않고 OrnamentPicture 가 한 장씩 그려 둡니다. 마을의 3D를 더 무겁게 하지 않습니다.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Dices, Lock, X } from "lucide-react";
import { PRIMARY_BUTTON } from "@/components/ui/styles";
import { useMessages } from "@/i18n/LocaleContext";
import { ORNAMENT_COLORS, type OrnamentColorKey } from "@/lib/decor/ornamentColors";
import { ORNAMENT_KINDS, PICK_COUNTS } from "@/lib/decor/ornamentKinds";
import { UPGRADE_LEVELS, patternOf, type OrnamentDesign, type OrnamentPicks, type TreeOrnament } from "@/lib/decor/treeOrnaments";
import { UI_COLORS } from "@/lib/village/theme";
import { stagedKey, type OrnamentStage } from "../upgradedOrnaments";
import { OrnamentPicture, releasePainter, type OrnamentLook } from "./OrnamentPicture";

interface OrnamentEditSheetProps {
  /** 바꿀 장식 (저장된 모습). 없으면 창이 닫혀 있습니다 */
  target: TreeOrnament | null;
  /** 지금 고르는 중인 모습 (트리에도 이 모습이 미리 보입니다) */
  design: OrnamentDesign | null;
  /** 고르는 값이 바뀔 때 */
  onChange: (slot: number, design: OrnamentDesign) => void;
  /** 바꾸기 버튼을 눌렀을 때. 끝날 때까지 버튼이 잠깁니다 */
  onSave: (slot: number, design: OrnamentDesign) => Promise<void>;
  /** 바꾸지 않고 닫을 때 */
  onClose: () => void;
}

const NAVY = UI_COLORS.navy;
const MUTED = UI_COLORS.muted;
/** 회전판 가운데 받침 색 */
const MIST = "#f2f3f7";

/** 회전판 한 칸의 너비(픽셀) */
const CELL = 74;

/** 밝은 바탕에서도 장식이 또렷하게 보이도록 주는 옅은 그림자 */
const SOFT_SHADOW = "drop-shadow(0 1.5px 2px rgba(35,43,82,0.28))";

/** 유리 구슬처럼 보이는 색 동그라미 (위쪽 반짝임 + 아래쪽 그늘) */
const glassy = (hex: string) => ({
  backgroundColor: hex,
  backgroundImage:
    "radial-gradient(circle at 32% 26%, rgba(255,255,255,0.78) 0, rgba(255,255,255,0) 36%), radial-gradient(circle at 68% 84%, rgba(0,0,0,0.26) 0, rgba(0,0,0,0) 58%)",
});

const hexOf = (key: OrnamentColorKey) => ORNAMENT_COLORS.find((c) => c.key === key)?.hex ?? "#ffffff";
const withPick = (picks: OrnamentPicks, index: number, pick: number) => picks.map((p, i) => (i === index ? pick : p)) as unknown as OrnamentPicks;
const sameDesign = (a: OrnamentDesign, b: OrnamentDesign) => a.kind === b.kind && a.color === b.color && a.picks.every((p, i) => p === b.picks[i]);
const pickOne = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** 회전판 한 칸 */
type Item = {
  key: string;
  label: string;
  on: boolean;
  pick: () => void;
  /** 색 고르기면 색 값 */
  swatch?: string;
  /** 장식 고르기면 그릴 모습 */
  look?: OrnamentLook;
};

/** 탭 하나. locked 면 unlockAt(%)에 열립니다 */
type Tab = { id: string; label: string; locked: boolean; unlockAt: number; items: Item[] };

/**
 * 탭 목록을 만듭니다: 모양 · 색 · 무늬 · 꾸미기 · 마무리
 *  - 무늬부터는 단계가 되어야 열립니다. 안 열린 것도 탭은 보여 줍니다 (언제 열리는지 알려 주려고)
 *  - 골라도 모습이 달라지지 않는 묶음은 뺍니다. (방울은 단계마다 무늬가 통째로 바뀌어서, 지난 단계의 무늬는 지금 모습에 영향이 없습니다)
 */
function buildTabs(
  t: ReturnType<typeof useMessages>,
  design: OrnamentDesign,
  stage: OrnamentStage,
  slot: number,
  base: TreeOrnament,
  change: (next: OrnamentDesign) => void,
): Tab[] {
  const hex = hexOf(design.color);
  const tabs: Tab[] = [
    {
      id: "shape",
      label: t.ornamentShape,
      locked: false,
      unlockAt: 0,
      items: ORNAMENT_KINDS.map((kind) => {
        const on = kind === design.kind;
        // 종류를 바꾸면 무늬도 그 종류의 처음 무늬로 바꿉니다 (종류마다 무늬가 다르기 때문). 원래 종류로 돌아오면 원래 무늬로 돌아옵니다
        const picks = on ? design.picks : kind === base.kind ? base.picks : patternOf(kind, slot);
        // 모양 칸은 "지금 고른 색"으로 그려서, 고르기 전에 어떻게 보일지 알 수 있게 합니다
        return { key: kind, label: t.ornamentKindNames[kind] ?? "", on, pick: () => change({ ...design, kind, picks }), look: { kind, color: hex, stage, picks } };
      }),
    },
    {
      id: "color",
      label: t.ornamentColor,
      locked: false,
      unlockAt: 0,
      items: ORNAMENT_COLORS.map((color) => ({
        key: color.key,
        label: t.colorNames[color.key] ?? "",
        on: color.key === design.color,
        pick: () => change({ ...design, color: color.key as OrnamentColorKey }),
        swatch: color.hex,
      })),
    },
  ];
  for (const index of [0, 1, 2] as const) {
    const label = t.ornamentPickTitles[index] ?? "";
    const unlockAt = UPGRADE_LEVELS[index] * 10;
    if (index >= stage - 1) {
      tabs.push({ id: `pick${index}`, label, locked: true, unlockAt, items: [] });
      continue;
    }
    const items: Item[] = Array.from({ length: PICK_COUNTS[design.kind][index] }, (_, pick) => {
      const picks = withPick(design.picks, index, pick);
      return {
        key: String(pick),
        label: t.ornamentOptionNames[design.kind]?.[index]?.[pick] ?? String(pick + 1),
        on: design.picks[index] === pick,
        pick: () => change({ ...design, picks }),
        look: { kind: design.kind, color: hex, stage, picks },
      };
    });
    const looks = new Set(items.map((item) => stagedKey(design.kind, stage, item.look!.picks)));
    if (looks.size > 1) tabs.push({ id: `pick${index}`, label, locked: false, unlockAt, items });
  }
  return tabs;
}

/** 회전판 칸 안의 그림: 색이면 유리 구슬, 장식이면 장식 그림 */
function Thumb({ item }: { item: Item }) {
  if (item.swatch) return <span className="size-[46px] rounded-full" style={{ ...glassy(item.swatch), boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.08)" }} />;
  return item.look ? <OrnamentPicture {...item.look} width={58} height={64} style={{ filter: SOFT_SHADOW }} /> : null;
}

/** 회전판: 옆으로 밀면 가운데에 멈춘 것이 골라집니다 */
function Carousel({ tab }: { tab: Tab }) {
  const strip = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const items = tab.items;
  const index = Math.max(0, items.findIndex((item) => item.on));

  /** 손으로 미는 중인지 (누른 것을 가운데로 데려오는 동안에는 "멈춘 곳 고르기"를 하지 않습니다) */
  const settling = useRef(false);
  /** i번째 칸이 가운데에 오는 스크롤 위치 */
  const centerOf = (el: HTMLDivElement, i: number) => {
    const cell = el.children[i + 1] as HTMLElement | undefined; // 0번은 왼쪽 빈 칸
    return cell ? cell.offsetLeft + cell.offsetWidth / 2 - el.clientWidth / 2 : i * CELL;
  };

  // 고른 것이 바뀌면(눌렀을 때·탭을 바꿨을 때) 그것을 가운데로 데려옵니다
  useLayoutEffect(() => {
    const el = strip.current;
    if (!el) return;
    const target = centerOf(el, index);
    if (Math.abs(el.scrollLeft - target) <= 2) return;
    settling.current = true;
    el.scrollTo({ left: target, behavior: "smooth" });
  }, [index, tab.id]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // 손으로 밀다가 멈추면(0.12초 동안 움직임이 없으면), 가운데에 온 것을 고릅니다
  const handleScroll = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const el = strip.current;
      if (!el) return;
      // 누른 것을 데려오는 움직임이 끝난 것이면 고르기를 다시 하지 않습니다
      if (settling.current) {
        settling.current = false;
        return;
      }
      // 가운데와 가장 가까운 칸을 고릅니다
      let nearest = 0;
      items.forEach((_, i) => {
        if (Math.abs(centerOf(el, i) - el.scrollLeft) < Math.abs(centerOf(el, nearest) - el.scrollLeft)) nearest = i;
      });
      const item = items[nearest];
      if (item && !item.on) item.pick();
    }, 120);
  };
  // 손가락을 대면 "손으로 미는 중"으로 바꿉니다
  const handleTouch = () => {
    settling.current = false;
  };
  /** 양옆 빈 칸: 첫 칸과 마지막 칸도 가운데까지 올 수 있게 절반씩 비워 둡니다 */
  const spacer = <span aria-hidden="true" className="h-px shrink-0" style={{ width: `calc(50% - ${CELL / 2}px)` }} />;

  return (
    <>
      <div className="relative">
        {/* 가운데 받침: 여기에 멈춘 것이 골라진 것입니다 */}
        <span aria-hidden="true" className="absolute left-1/2 top-1/2 size-[70px] -translate-x-1/2 -translate-y-1/2 rounded-[22px]" style={{ backgroundColor: MIST }} />
        <div
          ref={strip}
          onScroll={handleScroll}
          onPointerDown={handleTouch}
          onWheel={handleTouch}
          role="radiogroup"
          aria-label={tab.label}
          className="no-scrollbar relative flex h-[88px] snap-x snap-mandatory items-center overflow-x-auto"
          // 양 끝은 흐리게
          style={{ maskImage: "linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)" }}
        >
          {spacer}
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              role="radio"
              aria-checked={item.on}
              aria-label={item.label}
              onClick={item.pick}
              className="flex h-full shrink-0 snap-center items-center justify-center transition duration-300 motion-reduce:transition-none"
              // 크기는 모두 같게 두고(간격이 고르게 보이도록) 가운데 것만 또렷하게, 나머지는 흐리게
              style={{ width: CELL, opacity: item.on ? 1 : 0.45 }}
            >
              <Thumb item={item} />
            </button>
          ))}
          {spacer}
        </div>
      </div>
      <p aria-hidden="true" className="h-6 text-center text-[13px] font-bold" style={{ color: NAVY }}>
        {items[index]?.label}
      </p>
    </>
  );
}

/** 단계 표시: 점 4개 가운데 지금 단계만큼 채웁니다 */
function Pips({ stage }: { stage: number }) {
  return (
    <span className="flex gap-[3px]" aria-hidden="true">
      {[1, 2, 3, 4].map((n) => (
        <span key={n} className="size-[6px] rounded-full" style={{ backgroundColor: n <= stage ? UI_COLORS.accent : "#dfe1ea" }} />
      ))}
    </span>
  );
}

/** 작은 동그란 아이콘 버튼 (보이는 원은 32px, 누르는 영역은 44px) */
function RoundButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex size-11 items-center justify-center rounded-full transition active:scale-90">
      <span className="flex size-8 items-center justify-center rounded-full" style={{ backgroundColor: UI_COLORS.surface, color: NAVY }}>
        {children}
      </span>
    </button>
  );
}

/** 창 본문. 다른 장식으로 넘어가면(key가 바뀌면) 탭이 "모양"부터 다시 시작합니다 */
function Dock({ target, design, onChange, onSave, onClose }: Omit<OrnamentEditSheetProps, "target" | "design"> & { target: TreeOrnament; design: OrnamentDesign }) {
  const t = useMessages();
  const [tabId, setTabId] = useState("shape");
  const [busy, setBusy] = useState(false);
  const stage = Math.min(4, Math.max(1, target.stage)) as OrnamentStage;
  const change = (next: OrnamentDesign) => onChange(target.slot, next);
  const tabs = buildTabs(t, design, stage, target.slot, target, change);
  // 종류를 바꿔서 보던 탭이 사라졌으면(그 종류에는 고를 무늬가 없으면) 첫 탭으로
  const tab = tabs.find((item) => item.id === tabId) ?? tabs[0];
  const changed = !sameDesign(design, target);

  // 키보드 Esc 로 닫기 (컴퓨터에서 볼 때)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  // 아무거나 골라 주기: 무엇을 고를지 오래 고민하지 않게
  const shuffle = () => {
    const kind = pickOne(ORNAMENT_KINDS);
    change({ kind, color: pickOne(ORNAMENT_COLORS).key as OrnamentColorKey, picks: PICK_COUNTS[kind].map((count) => Math.floor(Math.random() * count)) as unknown as OrnamentPicks });
  };
  const submit = async () => {
    if (busy || !changed) return;
    setBusy(true);
    try {
      await onSave(target.slot, design);
    } finally {
      setBusy(false);
    }
  };

  return (
    // 💡 뒤를 덮는 층이 없습니다: 창 바깥(마을)은 그대로 보이고 누를 수 있습니다
    <section
      role="dialog"
      aria-label={t.ornamentEditTitle}
      className="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md rounded-t-[28px] bg-white shadow-[0_-10px_40px_rgba(20,26,54,0.22)] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-10 motion-safe:duration-300"
      style={{ color: NAVY }}
    >
      {/* 동그란 미리 보기: 창 위로 반쯤 올라와 있습니다. 모습이 바뀌면 한 번 통 튑니다 */}
      <div
        className="absolute -top-[46px] left-5 flex size-[104px] items-center justify-center rounded-full border-4 border-white shadow-[0_8px_22px_rgba(20,26,54,0.28)]"
        style={{ background: "radial-gradient(circle at 50% 28%, #3c7d57, #173e2a)" }}
      >
        <div key={`${design.color}-${stagedKey(design.kind, stage, design.picks)}`} className="motion-safe:animate-[ornament-pop_0.34s_cubic-bezier(0.34,1.56,0.64,1)]">
          <OrnamentPicture kind={design.kind} color={hexOf(design.color)} stage={stage} picks={design.picks} width={68} height={68} style={{ filter: "drop-shadow(0 4px 5px rgba(8,26,16,0.45))" }} />
        </div>
      </div>

      {/* 이름이 길면(キャンディケイン 등) 잘리지 않고 두 줄로 넘어갑니다 (좁은 화면 320px 대비) */}
      <header className="flex min-h-[62px] items-center gap-1 py-1.5 pl-[134px] pr-1">
        {/* flex-1: 이름 칸이 버튼 앞까지 남는 자리를 다 씁니다 (휴대폰 사파리에서 "2단계"가 잘리던 문제) */}
        <div className="min-w-0 flex-1">
          <h2 className="break-all text-[17px] font-bold leading-tight tracking-tight [&:lang(ko)]:break-keep">{t.ornamentKindNames[design.kind]}</h2>
          <p className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-[11px] font-bold leading-normal" style={{ color: MUTED }}>
            <Pips stage={stage} />
            {t.ornamentStage.replace("{n}", String(stage))}
          </p>
        </div>
        <div className="flex shrink-0 items-center">
          <RoundButton label={t.ornamentShuffle} onClick={shuffle}>
            <Dices className="size-4" aria-hidden="true" />
          </RoundButton>
          <RoundButton label={t.close} onClick={onClose}>
            <X className="size-4" strokeWidth={2.5} aria-hidden="true" style={{ color: MUTED }} />
          </RoundButton>
        </div>
      </header>

      {/* 글자 탭: 고른 탭 아래에 작은 점 */}
      {/* 💡 탭 수만큼 같은 너비의 칸으로 나눠서, 좁은 화면·일본어에서도 글자가 잘리지 않고 한 줄에 다 들어갑니다 */}
      <div role="tablist" className="grid px-2 pt-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((item) => {
          const on = item.id === tab.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTabId(item.id)}
              className="relative flex h-10 min-w-0 items-center justify-center gap-0.5 whitespace-nowrap px-0.5 text-[13px] font-bold tracking-tight transition"
              style={{ color: on ? NAVY : item.locked ? "#c0c4d0" : "#9aa0b3" }}
            >
              {item.locked && <Lock className="size-3" strokeWidth={2.75} aria-hidden="true" />}
              {item.label}
              {on && <span aria-hidden="true" className="absolute bottom-0.5 left-1/2 size-[5px] -translate-x-1/2 rounded-full" style={{ backgroundColor: NAVY }} />}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={tab.label}>
        {tab.locked ? (
          <p className="flex h-[112px] items-center justify-center gap-2 text-[14px] font-bold" style={{ color: MUTED }}>
            <Lock className="size-4" strokeWidth={2.5} aria-hidden="true" />
            {t.ornamentLockedAt.replace("{n}", String(tab.unlockAt))}
          </p>
        ) : (
          <Carousel tab={tab} />
        )}
      </div>

      <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-2">
        <button type="button" onClick={submit} disabled={busy || !changed} className={PRIMARY_BUTTON}>
          {busy && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
          {t.ornamentEditButton}
        </button>
      </div>
    </section>
  );
}

export function OrnamentEditSheet({ target, design, onChange, onSave, onClose }: OrnamentEditSheetProps) {
  const open = Boolean(target && design);
  // 창이 닫히면(또는 이 화면을 떠나면) 장식 그림용 3D 도화지를 끕니다 → 마을 화면만 남아 휴대폰이 덜 무거워집니다 (11.30)
  useEffect(() => {
    if (!open) releasePainter();
    return () => {
      if (open) releasePainter();
    };
  }, [open]);
  if (!target || !design) return null;
  return <Dock key={target.slot} target={target} design={design} onChange={onChange} onSave={onSave} onClose={onClose} />;
}
