"use client";

// 유료 편지지 전용 봉투 + 실링 왁스 20종 확인 화면 (12.11, /dev/envelope-seal)
// 봉투를 누르면 실제 편지 읽기 창과 같은 순서로 열리고, 다 열리면 그 유료 편지지가 펼쳐집니다.

import { useState } from "react";
import { SealedEnvelope } from "@/components/letters/premium/SealedEnvelope";
import { XmasPaper } from "@/components/letters/premium/papers";
import type { PremiumPaperKey } from "@/lib/letters/papers";

const SAMPLE = "メリークリスマス！\n今年もたくさん遊んでくれてありがとう。\n来年も一緒にいろんな所に行こうね。";

const LABEL: Record<PremiumPaperKey, string> = {
  santa: "① サンタの夜空",
  musicbox: "② オルゴールツリー",
  snowglobe: "③ スノードーム",
  fireplace: "④ 暖炉の夜",
  wreath: "⑤ 金箔リース",
  gingerbread: "⑥ ジンジャーブレッド",
  candycane: "⑦ キャンディケイン",
  snowman: "⑧ 雪だるま",
  reindeer: "⑨ トナカイ",
  presents: "⑩ プレゼント",
  auroraforest: "⑪ オーロラの森",
  ornaments: "⑫ オーナメント",
  poinsettia: "⑬ ポインセチア",
  bells: "⑭ ジングルベル",
  cocoa: "⑮ ホットココア",
  polarbear: "⑯ シロクマ",
  crystal: "⑰ 雪の結晶",
  candles: "⑱ 聖夜のキャンドル",
  penguin: "⑲ ペンギンの冬",
  lights: "⑳ イルミネーション",
};
/** 번호 순서(①~⑳)로 늘어놓습니다 */
const ORDER = Object.keys(LABEL) as PremiumPaperKey[];

function Item({ paper }: { paper: PremiumPaperKey }) {
  const [opened, setOpened] = useState(false);
  if (opened) {
    return (
      <div className="flex w-full flex-col items-center gap-3">
        <div className="flex w-full justify-center animate-[letter-unfold_420ms_cubic-bezier(0.2,0.8,0.2,1)_both]">
          <XmasPaper paper={paper} senderName="ゆい" content={SAMPLE} />
        </div>
        <button type="button" onClick={() => setOpened(false)} className="rounded-full bg-white/10 px-4 py-1.5 text-xs text-white/80">
          もう一度
        </button>
      </div>
    );
  }
  return <SealedEnvelope paper={paper} hint="封蝋を押して開ける" onOpened={() => setOpened(true)} />;
}

export function SealedEnvelopeDemo() {
  return (
    <main className="flex min-h-dvh flex-wrap items-start justify-center gap-x-10 gap-y-6 bg-[#1b2444] px-5 py-10 text-white">
      {ORDER.map((key) => (
        <section key={key} className="flex w-[340px] flex-col items-center">
          <p className="text-xs text-white/70">{LABEL[key]}</p>
          <Item paper={key} />
        </section>
      ))}
    </main>
  );
}
