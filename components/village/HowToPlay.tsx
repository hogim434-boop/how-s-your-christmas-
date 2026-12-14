"use client";

// "이용 방법" 안내 창입니다. (11.27 사용자 요청: 처음 온 사람에게 어떤 서비스인지 알려 주기)
// 로그인하고 마을에 처음 들어왔을 때 한 번 자동으로 뜨고, 그 뒤로는 메뉴의 "이용 방법"으로 다시 볼 수 있습니다.
// 다섯 단계(친구 초대 → 편지 쓰기 → 트리 꾸미기 → 장식 바꾸기 → 스토리로 편지 받기)를 한 장씩 넘겨 보며, 단계마다 실제 마을 화면 그림을 함께 보여 줍니다.
// 4단계 "장식 꾸미기"는 12.2 사용자 요청으로 추가했습니다 (트리 장식을 눌러 모양·색을 바꿀 수 있다는 안내).
// 5단계 "스토리로 편지 받고 내 집 꾸미기"는 12.4 사용자 요청으로 추가했습니다 (스토리 편지 링크 + 받은 편지로 집 업그레이드, Task 033).
//   그림(story4-*.jpg, couple-story4-*.jpg)은 연습용 마을 /village/demo?n=6&level=6&guest=1 (커플: ?couple=1&level=10&guest=1)에서
//   카메라를 내 집 쪽으로 돌려 찍었습니다 (이름표의 💌 칩이 보이게, 화면 버튼은 숨김).
//   ⚠️ 12.4 사용자 결정: 높은 단계 집은 스포가 되므로 1단계 집(대문 앞 마루, 💌 3/5)까지만 가깝게 보여 줍니다. 모자이크·가림 디자인은 쓰지 않기로 함
// 창 틀은 다른 창과 같은 아래에서 올라오는 창(Overlay)을 그대로 씁니다.
//
// 🖼️ 그림은 public/howto/ 안에 있습니다 (연습용 마을 /village/demo 를 찍은 것, 960×640).
//    이름표·"편지 쓰기" 말풍선에 글자가 들어 있어서 언어별로 한 장씩 있습니다: invite-ko.jpg, invite-ja.jpg ...
//    ⚠️ 그림을 다시 찍어 넣을 때는 파일 이름도 바꿔 주세요 (예: invite2-ko.jpg).
//       같은 이름이면 브라우저와 Next.js가 기억해 둔 예전 그림을 한동안 계속 보여 줍니다.
//
// 💑 커플 마을은 이용 방법이 따로 있습니다 (Task 018, 12.1 사용자 요청): 연인 초대 → 질문에 하나씩 답하기 → 마지막 편지와 12.25.
//    그림은 연습용 커플 마을 /village/demo?couple=1 을 찍은 것입니다 (couple-invite-ko.jpg ...).
//
// 🎄 장식 꾸미기 그림(ornament-*.jpg, couple-ornament-*.jpg)은 걷는 3D 화면에서 트리 장식을 눌러 바꾸기 창을 연 모습입니다.
//    홍보 영상 촬영 모드(?shoot=)는 쓰지 않았고, 사람이 2~5명 보이게 찍었습니다:
//    친구 마을 /village/demo?n=4&level=10, 커플 마을 /village/demo?couple=1&dev=1&level=10 (840×560 화면, 위쪽 표시는 숨김)

import { useContext, useState } from "react";
import Image from "next/image";
import Overlay from "@/components/overlay/Overlay";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/ui/styles";
import { LocaleContext, useMessages } from "@/i18n/LocaleContext";
import { isChinese, type Locale } from "@/i18n/messages";
import { UI_COLORS } from "@/lib/village/theme";
import { Sentences } from "@/components/ui/Sentences";

interface HowToPlayProps {
  open: boolean;
  onClose: () => void;
  /** 마을 종류. 커플 마을이면 커플 전용 이용 방법을 보여 줍니다 */
  kind?: "friends" | "couple";
  /**
   * 있으면 마지막 단계의 「시작하기」 대신 「친구 초대하기」 + 「나중에」를 보여 줍니다 (12.5)
   * 💡 마을을 만든 사람이 아직 혼자일 때만 넘겨받습니다. 자동으로 초대 창을 띄우지 않고,
   *    사용 방법을 다 읽은 사람이 직접 고르게 하려는 것입니다
   */
  onInvite?: () => void;
  /** 「나중에」를 눌렀을 때 (기록용). 그 뒤 창은 onClose로 닫힙니다 */
  onLater?: () => void;
}

/** 「나중에」 글자 색: 설명 글자(UI_COLORS.muted)보다 옅은 회색. 이 버튼에서만 씁니다 */
const LATER_COLOR = "#9aa0b3";

/** 단계별 그림 파일 이름의 앞부분 (뒤에 -ko.jpg / -ja.jpg 가 붙습니다) */
const STEP_IMAGES = {
  friends: ["invite", "letter", "decor", "ornament", "story4"],
  couple: ["couple-invite", "couple-question", "couple-decor", "couple-ornament", "couple-story4"],
} as const;

/**
 * 5단계 "스토리로 편지 받기" 문구 (12.4 추가)
 * 💡 messages.ts에 넣으면 다른 작업 중인 영어 문구 파일(messagesEn.ts)의 모양 검사가 깨져서, 이 파일에 따로 둡니다
 *    (편지함 카드의 문구 GuestLettersSection.tsx 와 같은 방식)
 */
const STORY_STEP: Record<Locale, { friends: { title: string; desc: string }; couple: { title: string; desc: string } }> = {
  ja: {
    friends: {
      title: "村の外からも手紙をもらおう",
      desc: "メニューからストーリーにリンクを載せると、村の外の友だちからも手紙が届きます。手紙が増えるほど、あなたの家が華やかになります",
    },
    couple: {
      title: "村の外からも手紙をもらおう",
      desc: "ストーリーにリンクを載せると、友だちからも手紙が届きます。手紙が増えるほど家が華やかになります（質問の回答は数えません）",
    },
  },
  ko: {
    friends: {
      title: "마을 밖 친구들에게도 편지 받기",
      desc: "메뉴의 '내 집 업그레이드'에서 스토리에 링크를 올리면 마을 밖 친구도 편지를 쓸 수 있어요. 마을 편지와 합쳐 모일수록 내 집이 화려해져요",
    },
    couple: {
      title: "마을 밖 친구들에게도 편지 받기",
      desc: "메뉴의 '내 집 업그레이드'에서 스토리에 링크를 올리면 친구들도 편지를 쓸 수 있어요. 편지가 모일수록 내 집이 화려해져요 (질문지 답은 세지 않아요)",
    },
  },
  en: {
    friends: {
      title: "Get letters from outside the village",
      desc: "Share your link on your Story from “Upgrade my house” in the menu. The more letters you get, the fancier your house",
    },
    couple: {
      title: "Get letters from outside the village",
      desc: "Share your link on your Story from “Upgrade my house” in the menu. More letters, fancier house (question answers don't count)",
    },
  },
  zh: {
    friends: {
      title: "也向小镇以外的朋友收信",
      desc: "在菜单的「升级我的家」里把链接发到快拍，小镇以外的朋友也能给你写信。信越多，你的家就越漂亮",
    },
    couple: {
      title: "也向小镇以外的朋友收信",
      desc: "在菜单的「升级我的家」里把链接发到快拍，朋友们也能给你写信。信越多，家就越漂亮（问答的回答不计入）",
    },
  },
  "zh-TW": {
    friends: {
      title: "也向小鎮以外的朋友收信",
      desc: "從選單的「升級我的家」把連結發到限時動態，小鎮以外的朋友也能寫信給你。信越多，你的家就越漂亮",
    },
    couple: {
      title: "也向小鎮以外的朋友收信",
      desc: "從選單的「升級我的家」把連結發到限時動態，朋友們也能寫信給你。信越多，家就越漂亮（問答的回答不計入）",
    },
  },
};

export function HowToPlay({ open, onClose, kind = "friends", onInvite, onLater }: HowToPlayProps) {
  const t = useMessages();
  return (
    <Overlay open={open} onClose={onClose} title={kind === "couple" ? t.coupleHowToTitle : t.howToTitle}>
      {/* 창이 닫히면 이 부품이 통째로 사라지므로, 다시 열 때는 항상 1단계부터 시작합니다 */}
      <HowToSteps onClose={onClose} kind={kind} onInvite={onInvite} onLater={onLater} />
    </Overlay>
  );
}

function HowToSteps({
  onClose,
  kind,
  onInvite,
  onLater,
}: {
  onClose: () => void;
  kind: "friends" | "couple";
  onInvite?: () => void;
  onLater?: () => void;
}) {
  const t = useMessages();
  const locale = useContext(LocaleContext);
  // 그림 언어: 영어·중국어 그림은 아직 찍지 않아서, 그 화면에서는 일본어 그림을 씁니다 (12.4, 12.14)
  const imageLocale = locale === "en" || isChinese(locale) ? "ja" : locale;
  // 지금 보고 있는 단계 (0부터 시작)
  const [step, setStep] = useState(0);

  const steps =
    kind === "couple"
      ? [
          { title: t.coupleHowToStep1Title, desc: t.coupleHowToStep1Desc },
          { title: t.coupleHowToStep2Title, desc: t.coupleHowToStep2Desc },
          { title: t.coupleHowToStep3Title, desc: t.coupleHowToStep3Desc },
          { title: t.coupleHowToStep4Title, desc: t.coupleHowToStep4Desc },
          STORY_STEP[locale].couple,
        ]
      : [
          { title: t.howToStep1Title, desc: t.howToStep1Desc },
          { title: t.howToStep2Title, desc: t.howToStep2Desc },
          { title: t.howToStep3Title, desc: t.howToStep3Desc },
          { title: t.howToStep4Title, desc: t.howToStep4Desc },
          STORY_STEP[locale].friends,
        ];
  const isLast = step === steps.length - 1;
  const current = steps[step];

  return (
    <div className="flex flex-col pt-1">
      {/* 그림 자리. 단계 그림을 모두 겹쳐 두고 지금 단계의 그림만 보이게 합니다 (미리 불러 두어 넘길 때 바로 보입니다) */}
      <div
        className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl"
        style={{ backgroundColor: UI_COLORS.surface }}
      >
        {STEP_IMAGES[kind].map((name, i) => (
          <Image
            key={name}
            src={`/howto/${name}-${imageLocale}.jpg`}
            alt={i === step ? steps[i].title : ""}
            aria-hidden={i !== step}
            width={960}
            height={640}
            sizes="(min-width: 448px) 408px, 100vw"
            loading="eager"
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none ${
              i === step ? "opacity-100" : "opacity-0"
            }`}
          />
        ))}
      </div>

      {/* 설명. aria-live: 단계가 바뀌면 화면 읽기 도구가 새 내용을 읽어 줍니다.
          min-h: 설명 길이가 달라도 아래 버튼이 위아래로 움직이지 않게 자리를 잡아 둡니다 */}
      <div aria-live="polite" className="min-h-[7.5rem] px-1 pt-4">
        <p className="text-xs font-bold" style={{ color: UI_COLORS.accent }}>
          <span aria-hidden="true">STEP {step + 1}</span>
          <span className="sr-only">{t.howToStepOf.replace("{n}", String(step + 1)).replace("{total}", String(steps.length))}</span>
        </p>
        <p className="mt-1 text-[17px] font-bold tracking-tight">{current.title}</p>
        <p className="mt-1.5 text-sm leading-relaxed" style={{ color: UI_COLORS.muted }}>
          <Sentences text={current.desc} />
        </p>
      </div>

      {/* 지금 몇 번째인지 보여 주는 점 */}
      <div aria-hidden="true" className="flex justify-center gap-1.5 pb-4">
        {steps.map((s, i) => (
          <span
            key={s.title}
            className={`h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${i === step ? "w-5" : "w-1.5"}`}
            style={{ backgroundColor: i === step ? UI_COLORS.navy : "#d5d8e3" }}
          />
        ))}
      </div>

      <div className="flex gap-2">
        {step > 0 && (
          <button type="button" onClick={() => setStep(step - 1)} className={`${SECONDARY_BUTTON} !w-auto shrink-0 px-6`}>
            {t.howToBack}
          </button>
        )}
        {/* 마지막 단계: 초대 버튼을 받았으면 「친구 초대하기」, 아니면 지금까지처럼 「시작하기」 */}
        {isLast && onInvite ? (
          <button type="button" onClick={onInvite} className={PRIMARY_BUTTON}>
            {kind === "couple" ? t.howToInviteCouple : t.howToInvite}
          </button>
        ) : (
          <button type="button" onClick={isLast ? onClose : () => setStep(step + 1)} className={PRIMARY_BUTTON}>
            {isLast ? t.howToStart : t.howToNext}
          </button>
        )}
      </div>
      {/* 「나중에」: 누르면 그냥 닫힘. 초대 버튼으로 시선이 가도록 작고 옅게 둡니다 (12.5 사용자 요청)
          💡 글자만 작게 하고 누르는 영역(px-4 py-2)은 그대로 두어 손가락으로 누르기 어려워지지 않게 합니다 */}
      {isLast && onInvite && (
        <button
          type="button"
          onClick={() => {
            onLater?.();
            onClose();
          }}
          className="mt-1 self-center px-4 py-2 text-xs font-normal underline-offset-4 hover:underline"
          style={{ color: LATER_COLOR }}
        >
          {t.howToLater}
        </button>
      )}
    </div>
  );
}
