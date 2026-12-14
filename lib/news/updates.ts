// 운영자가 올리는 "업데이트 소식(お知らせ)" 목록입니다. (12.5)
//
// 💡 어디에 보이나요?
//    마을 화면의 메뉴를 열면 맨 위에 최근 소식이 사진 배너로 보이고, 누르면 お知らせ 창(목록·상세)이 열립니다.
//    아직 안 본 소식이 있으면 메뉴 버튼에 빨간 점이 뜹니다. (계산: lib/news/news.ts, 화면: components/village/hud/News*.tsx)
//
// 💡 새 소식을 올리는 법
//    1) 아래 목록의 "맨 위"에 한 덩어리를 추가합니다 (최신이 맨 위)
//    2) id는 날짜("2026-12-06")로 씁니다. 같은 날 두 번째 소식이면 "2026-12-06-2"처럼 뒤에 번호를 붙입니다
//       ⚠️ id는 "새 소식인지"를 가리는 데 쓰입니다. 한 번 올린 소식의 id는 바꾸지 마세요
//    3) category(종류)를 하나 고릅니다: "update"(アップデート) · "event"(イベント) · "fix"(不具合 수정)
//       お知らせ 창의 탭과 색 라벨이 이 값으로 나뉩니다
//    4) 일본어(ja)·한국어(ko)·영어(en)·중국어 간체(zh)·번체(zh-TW)를 모두 적습니다. body(설명)는 없어도 되고, \n으로 문단을 나눕니다
//       💡 한국어 제목에 "할 수"·"볼 수"처럼 떨어지면 어색한 말이 있으면 사이를 \u00a0(줄 안 바뀌는 띄어쓰기)로 씁니다
//    5) 사진은 꼭 1장 이상 넣습니다 (상세 화면 맨 위를 채움). 아래 "사진 넣는 법"
//    6) 기능 소개라면 guide에 "어느 메뉴 줄인지"를 적으면, 상세 화면 아래에 메뉴 그림으로 위치를 보여 줍니다
//    7) 배포하면 그대로 화면에 나옵니다
//
// 💡 사진 넣는 법
//    1) 사진 파일을 public/news/ 폴더에 넣습니다 (예: public/news/2026-12-06-letterbox.jpg)
//       - 가로 960~1080px, 가로:세로 16:9 정도가 배너·상세 모두에 잘 맞습니다. 큰 원본(수 MB)은 줄여서 넣어 주세요
//       - 화면에서는 Next.js가 폰 크기에 맞게 줄이고 가벼운 형식으로 바꿔 보내 줍니다(next/image)
//    2) images에 적습니다. src는 "/news/파일이름" (public은 빼고 씁니다)
//       width·height는 원본 사진의 가로·세로 픽셀입니다 (macOS: sips -g pixelWidth -g pixelHeight 파일)
//    3) 언어마다 다른 사진이면 src를 { ja: "...", ko: "...", en: "..." }로 적습니다. 없는 언어는 일본어 사진을 씁니다
//    4) 여러 장이면 상세 화면에서 옆으로 넘겨 봅니다. 배너·목록에는 첫 장이 쓰입니다

import type { Locale } from "@/i18n/messages";

export type NewsText = {
  /** 제목 한 줄 */
  title: string;
  /** 설명 (없어도 됨). \n으로 문단을 나눕니다 */
  body?: string;
};

/** 소식 종류: お知らせ 창의 탭 (アップデート · イベント · 不具合) */
export const NEWS_CATEGORIES = ["update", "event", "fix"] as const;
export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

/**
 * 상세 화면의 "어디서 볼 수 있는지" 메뉴 그림이 가리킬 메뉴 줄.
 *  - houseUpgrade: 메뉴의 「家をレベルアップ」
 * 💡 다른 기능을 가리켜야 하면 여기와 components/village/hud/NewsMenuGuide.tsx에 하나씩 더합니다
 */
export type NewsGuide = "houseUpgrade";

/** 소식에 붙이는 사진 한 장 */
export type NewsImage = {
  /** "/news/파일이름". 언어마다 다른 사진이면 { ja, ko, en } (없는 언어는 ja) */
  src: string | ({ ja: string } & Partial<Record<Locale, string>>);
  /** 원본 사진의 가로·세로 픽셀 (화면에 뜨기 전 자리 잡기용) */
  width: number;
  height: number;
};

export type NewsItem = {
  /** 소식 이름표. 날짜 모양("2026-12-06", 같은 날 두 번째면 "2026-12-06-2") */
  id: string;
  /** 보여 줄 날짜 ("2026-12-06") */
  date: string;
  /** 종류 (탭·색 라벨) */
  category: NewsCategory;
  text: Record<Locale, NewsText>;
  /**
   * 사진 (꼭 1장 이상). [NewsImage, ...NewsImage[]]: "첫 칸은 반드시 있고 뒤는 몇 장이든"이라는 뜻이라,
   * 빈 목록 []을 적으면 타입 검사에서 오류가 나 바로 알 수 있습니다
   */
  images: [NewsImage, ...NewsImage[]];
  /** 상세 화면 아래 "여기서 볼 수 있어요" 메뉴 그림 (없어도 됨) */
  guide?: NewsGuide;
};

export const NEWS: NewsItem[] = [
  {
    // 펫 추가 소식 (12.11 사용자 확정 문구). 지금은 강아지만 고를 수 있고, 나머지 펫·펫 아이템은 추가 예정
    // 문장마다 \n으로 끊으면 짧은 문장 뒤가 비어 보여서, 두 문단(지금 할 수 있는 것 / 앞으로 나올 것)으로 이어 씁니다 (12.11 사용자 요청: 오른쪽 끝까지 채우기)
    id: "2026-12-11",
    date: "2026-12-11",
    category: "update",
    text: {
      ja: {
        // 일본 앱 공지에서 흔히 쓰는 말투로 (직역하지 않기, 12.11 사용자 요청). 「第1弾」= 차례로 나오는 것의 첫 번째
        title: "ペット機能を追加しました！",
        // \u2060: 보이지 않는 "여기서 줄 바꾸지 마" 표시. 본문은 글자 단위로 줄이 바뀌므로 「お楽しみ/に！」처럼 끝인사가 갈라지지 않게 묶습니다
        body: "着せ替えからペットを選ぶと、村の中を一緒にお散歩できます。第1弾は子犬です！\n今後は子猫やうさぎなどの新しいペットや、ペット用アイテムも追加予定です。お\u2060楽\u2060し\u2060み\u2060に\u2060！",
      },
      ko: {
        // \u00a0: "할 / 수", "기대해 / 주세요"처럼 붙어야 할 말이 줄바꿈으로 갈라지지 않게 묶어 둡니다
        title: "펫을 추가할\u00a0수 있게 되었습니다!",
        // 말끝이 「~습니다」로만 이어지면 딱딱해서 줄마다 다르게 끝냅니다 (12.11 사용자 피드백: 로봇이 쓴 것 같음)
        body: "꾸미기에서 펫을 골라 마을을 함께 돌아다녀\u00a0보세요!\n첫 번째 펫은 강아지입니다.\n고양이, 토끼 같은 새로운 펫과 펫 꾸미기 아이템도 곧 찾아옵니다. 기대해\u00a0주세요!",
      },
      en: {
        // 마지막 단어 하나만 다음 줄에 혼자 남지 않게, 끝의 두 단어를 \u00a0로 묶습니다
        title: "You can now add a\u00a0pet!",
        body: "Pick a pet in the Wardrobe and it will follow you around the\u00a0village. The puppy is ready to join you\u00a0now.\nMore pets like kittens and bunnies, plus pet accessories, are coming\u00a0soon. Stay\u00a0tuned!",
      },
      zh: {
        title: "宠物功能上线啦！",
        body: "在换装里选一只宠物，它就会陪你在小镇里散步。首位伙伴是小狗！\n后续还会陆续上线小猫、小兔等新宠物和宠物配饰，敬请期待！",
      },
      "zh-TW": {
        title: "寵物功能上線囉！",
        body: "在換裝裡選一隻寵物，牠就會陪你在小鎮裡散步。第一位夥伴是小狗！\n之後還會陸續推出小貓、小兔等新寵物和寵物配件，敬請期待！",
      },
    },
    // 아침 마을, 트리 앞에서 캐릭터 왼쪽에 강아지가 선 실제 화면 (꾸미기 화면을 넓게 찍어 자름, 12.11 시안 A 아침 버전). 글자가 없어 세 언어 같은 사진
    images: [{ src: "/news/2026-12-11-pets.jpg", width: 960, height: 540 }],
  },
  {
    // 유료 편지지 20종 판매 시작 소식 (12.10 밤 판매 시작, 12.10 사용자 확정 문구)
    id: "2026-12-10",
    date: "2026-12-10",
    category: "update",
    text: {
      ja: {
        // 일본어는 화면에서 말마디 줄바꿈 자리가 자동으로 들어갑니다(insertJaBreaks).
        // 본문 세 줄은 작은 폰(가로 360px)에서도 한 줄씩 들어가는 길이로 맞췄습니다 (12.10 사용자 요청: 줄바꿈이 거슬리지 않게)
        title: "クリスマスの便箋が20種類増えました",
        body: "クリスマス限定のエフェクト便箋が登場！\n解放すると、全ての便箋が使えます。\n大切な人に、限定便箋で送ってみよう！",
      },
      ko: {
        //  : 줄이 바뀌지 않는 띄어쓰기. "볼 / 수", "보내 / 봐요"처럼 붙어야 할 말이 갈라지지 않게 묶어 둡니다
        title: "크리스마스 편지지가 20종 늘었습니다",
        body: "크리스마스 한정 이펙트 편지지가 추가되었습니다!\n잠금을 해제하면 모든 편지지를 사용할 수 있게 됩니다.\n지금 바로 소중한 사람들에게 한정 편지지로 편지를 보내 봐요!",
      },
      en: {
        // 마지막 단어 하나만 다음 줄에 혼자 남지 않게, 끝의 두 단어를  로 묶습니다
        title: "20 new Christmas stationery designs",
        body: "Limited-edition Christmas stationery with special effects is here!\nUnlock them all to use every design.\nSend a letter on limited stationery to someone special today!",
      },
      zh: {
        title: "新增20款圣诞信纸",
        body: "带特效的圣诞限定信纸登场！\n解锁后即可使用全部信纸。\n用限定信纸给重要的人写封信吧！",
      },
      "zh-TW": {
        title: "新增20款聖誕信紙",
        body: "帶有特效的聖誕限定信紙登場！\n解鎖後就能使用所有信紙。\n用限定信紙寫封信給重要的人吧！",
      },
    },
    // 바로 보이는 3종(오르골 트리·스노우볼·산타의 밤하늘) + 실루엣 5장. 숨긴 17종은 실루엣으로만 보여 줍니다 (앱 화면과 같게)
    // 사진 속 편지지는 /dev/paper-xmas 견본을 찍은 것이고, 글자가 없어서 세 언어 모두 같은 사진을 씁니다
    images: [{ src: "/news/2026-12-10-papers.jpg", width: 960, height: 540 }],
  },
  {
    id: "2026-12-05",
    date: "2026-12-05",
    category: "update",
    text: {
      ja: {
        // \u200b: 보이지 않는 줄바꿈 자리. "レベルアップできるようになりました"가 한 말마디로 묶여
        // 한 줄을 넘으면 "なり/ました"처럼 아무 데서나 잘리므로, 끊어도 되는 자리를 직접 표시합니다
        title: "家をレベルアップ\u200bできるように\u200bなりました",
        body: "手紙が届くたびに、家がレベルアップします。\nリンクを送って、村の外の友達からも手紙を受け取れます。",
      },
      ko: {
        // \u00a0: 줄이 바뀌지 않는 띄어쓰기. "집을 업그레이드할 수 있게 / 되었습니다"로만 나뉘도록 앞쪽을 붙여 둡니다 (12.5 사용자 요청)
        title: "집을\u00a0업그레이드할\u00a0수\u00a0있게 되었습니다",
        body: "편지를 받을 때마다 집이 업그레이드가 됩니다.\n링크를 보내, 마을 밖 친구에게도 편지를 받을 수 있습니다.",
      },
      en: {
        title: "You can now upgrade your house",
        body: "Your house gets fancier with every letter you receive.\nShare your link so friends outside your village can write to you too.",
      },
      zh: {
        title: "小屋升级功能上线",
        body: "每收到一封信，你的家就会升级。\n把链接分享出去，小镇以外的朋友也能给你写信。",
      },
      "zh-TW": {
        title: "小屋升級功能上線",
        body: "每收到一封信，你的家就會升級。\n把連結分享出去，小鎮以外的朋友也能寫信給你。",
      },
    },
    // 집은 2단계(イルミネーションが輝く家)까지만 보여 줍니다 (뒤 단계는 스포하지 않기, 12.5 사용자 요청). 저녁 하늘
    images: [{ src: "/news/2026-12-05-house.jpg", width: 960, height: 540 }],
    guide: "houseUpgrade",
  },
];
