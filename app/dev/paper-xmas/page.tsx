// 개발용 확인 화면: 크리스마스 유료 편지지 견본 20종 (12.9). 주소: /dev/paper-xmas
// 배포된 서비스(운영)에서는 닫혀 있습니다: 다른 개발용 화면과 같이 처음 화면으로 보냅니다.
//
// Next.js 16: searchParams(?뒤 값)는 Promise라서 await로 꺼냅니다.
// 이 프로젝트는 cacheComponents 모드라서, 요청마다 달라지는 값을 읽는 부분은 <Suspense>로 감쌉니다.

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { XmasPaper, type XmasKey } from "@/components/letters/premium/papers";
import { devToolsEnabled } from "@/lib/auth/next";
import { LocaleProvider } from "@/components/LocaleProvider";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const SAMPLE = "メリークリスマス！\n今年もたくさん遊んでくれてありがとう。\n来年も一緒にいろんな所に行こうね。";
// ?lang=ko 로 열면 한국어 예문으로 보여 줍니다 (12.11 매거진 홍보용 캡처)
const SAMPLE_KO = "메리 크리스마스!\n올해도 같이 놀아 줘서 고마워.\n내년에도 함께 여기저기 놀러 가자.";
const LIST: { key: XmasKey; label: string }[] = [
  { key: "santa", label: "① サンタの夜空" },
  { key: "musicbox", label: "② オルゴールツリー（押す）" },
  { key: "snowglobe", label: "③ スノードーム（押す・振る）" },
  { key: "fireplace", label: "④ 暖炉の夜" },
  { key: "wreath", label: "⑤ 金箔リース" },
  { key: "gingerbread", label: "⑥ ジンジャーブレッド" },
  { key: "candycane", label: "⑦ キャンディケイン" },
  { key: "snowman", label: "⑧ 雪だるま（押す）" },
  { key: "reindeer", label: "⑨ トナカイ" },
  { key: "presents", label: "⑩ プレゼント（押す）" },
  { key: "auroraforest", label: "⑪ オーロラの森" },
  { key: "ornaments", label: "⑫ オーナメント" },
  { key: "poinsettia", label: "⑬ ポインセチア" },
  { key: "bells", label: "⑭ ジングルベル（押す）" },
  { key: "cocoa", label: "⑮ ホットココア" },
  { key: "polarbear", label: "⑯ シロクマ" },
  { key: "crystal", label: "⑰ 雪の結晶" },
  { key: "candles", label: "⑱ 聖夜のキャンドル" },
  { key: "penguin", label: "⑲ ペンギンの冬" },
  { key: "lights", label: "⑳ イルミネーション" },
];

async function PreviewContent({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  if (!devToolsEnabled()) redirect("/");
  // ?only=santa 처럼 하나만 볼 수도 있습니다
  const only = typeof query.only === "string" ? query.only : undefined;
  const ko = query.lang === "ko";
  const list = only ? LIST.filter((p) => p.key === only) : LIST;
  return (
    <LocaleProvider linkLocale={ko ? "ko" : "ja"} linkFirst>
    <main className="flex min-h-dvh flex-col items-center gap-8 bg-[#1b2444] px-5 py-10">
      {list.map((p) => (
        <section key={p.key} className="flex w-full flex-col items-center gap-2">
          <p className="text-xs text-white/70">{p.label}</p>
          <XmasPaper paper={p.key} senderName={ko ? "지우" : "ゆい"} content={ko ? SAMPLE_KO : SAMPLE} />
        </section>
      ))}
    </main>
    </LocaleProvider>
  );
}

export default function XmasPaperPreviewPage(props: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#1b2444]" />}>
      <PreviewContent searchParams={props.searchParams} />
    </Suspense>
  );
}
