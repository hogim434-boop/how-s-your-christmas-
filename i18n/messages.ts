// 화면에 보이는 문구를 일본어·한국어로 한곳에 모아 두는 "문구 사전"입니다.
// 화면 코드에는 글자를 직접 쓰지 않고, 여기서 꺼내 씁니다.
// 그래야 문구를 고칠 때 이 파일 하나만 보면 되고, 두 언어가 어긋나지 않습니다.

/** 지원하는 언어: ja(일본어), ko(한국어) */
export type Locale = "ja" | "ko";

/** 문구 사전의 모양(키 목록). 두 언어 모두 이 모양을 똑같이 지켜야 합니다. */
export type Messages = {
  /** 서비스 이름 (언어와 상관없이 같음) */
  appName: string;
  /** 첫 화면 아래쪽 안내 문구 */
  tagline: string;
  /** 겹쳐 뜨는 창의 닫기 버튼 (화면 읽기 도구용 이름) */
  close: string;
  /** 내 집 위에 뜨는 이름표 */
  myHouse: string;
  /** 3D 마을을 불러오는 동안 보이는 문구 */
  villageLoading: string;
  /** 우체통 접근성 이름 (화면 읽기 도구용). {name} 자리에 주민 이름이 들어갑니다 */
  mailboxLabel: string;
  /** 편지를 이미 보낸 우체통의 표시 이름 */
  mailboxSent: string;
  /** 내 우체통 가까이 갔을 때 뜨는 버튼 */
  openLetterboxPrompt: string;
  /** 크리스마스까지 남은 날 표시. {n} 자리에 숫자가 들어갑니다 (예: "D-30") */
  ddayLabel: string;
  /** 12.25 ~ 12.26에 D-day 자리에 보이는 글자 */
  merryChristmas: string;
  /** D-day 숫자 아래 작은 글자 */
  untilChristmas: string;
  /** 화면 읽기 도구용: 진행률 */
  progressAria: string;
  /** 진행률 게이지 (F008): 제목 / 안내 한 줄 / 잠긴 단계 표시 */
  gaugeTitle: string;
  gaugeHint: string;
  gaugeLocked: string;
  /** 아직 못 간 단계를 눌렀을 때: 어떤 장식인지 알려 주지 않는 문구 */
  gaugeSecret: string;
  /** 걷기 안내 */
  tapHint: string;
  /** 트리 전체 보기 / 마을로 돌아가기 버튼 */
  treeView: string;
  /** 둥근 버튼 아래 작은 글자 (트리 보기 / 마을로) */
  treeShort: string;
  backShort: string;
  backToVillage: string;
  /** 아이콘 버튼 이름 */
  letterbox: string;
  customize: string;
  invite: string;
  menu: string;
  /** 친구에게 쓰는 편지 창 제목. {name} 자리에 이름 */
  writeLetterTitle: string;
  /** 초대 링크 복사 결과 안내 */
  inviteCopied: string;
  inviteCopyFailed: string;
  /** 주민 1명일 때 보이는 초대 카드 */
  /** 메뉴 버튼을 가리키는 한 번짜리 안내 (초대는 메뉴 안에 있다는 것을 알려 줌) */
  menuHint: string;
  inviteCopyButton: string;
  /** 메뉴 창 */
  logout: string;
  /** 메뉴: 하늘(시간대) 고르기와 세 가지 이름 */
  skyMode: string;
  skyDay: string;
  skyNight: string;
  /** 메뉴: 언어 고르기 */
  language: string;
  appComingSoon: string;
  /** 개발용 단계 슬라이더 이름 (?dev일 때만 보임) */
  devLevel: string;
  /** 장식 단계가 올라갔을 때 뜨는 안내 카드의 제목. {n} 자리에 진행률 숫자가 들어갑니다 */
  decorLevelUpTitle: string;
  /** 단계가 오른 순간 "몇 % 달성!" 아래에서 새 장식 이름 앞에 붙는 말 */
  decorNewLabel: string;
  /** 트리 장식(오너먼트)이 달리는 단계(20·40·60%)에서는 이름 대신 이 한 줄만 보여 줍니다 (11.30 사용자 요청) */
  decorOrnamentAdded: string;
  /** 재방문 배너 (Task 020): 없는 동안 새 장식이 달렸을 때 */
  revisitOrnament: string;
  /** 여러 단계가 한꺼번에 올랐을 때 장식 이름 뒤에 붙는 말. {n} = 나머지 단계 수 */
  revisitOrnamentMore: string;
  /** 재방문 배너: 12.25 이후 처음 들어왔을 때 */
  revisitUnlock: string;
  /** 단계마다 새로 생기는 장식 이름 (첫 번째 = 10%, 열 번째 = 100%). 순서는 lib/decor/decorTable.ts의 DECOR_STAGES와 같습니다 */
  decorNames: readonly string[];
  /** 편지 쓰기 창 (F004·F006). {name} 자리에 이름, {max} 자리에 글자 수 제한 */
  letterTo: string;
  letterFrom: string;
  letterInputPlaceholder: string;
  letterLockNote: string;
  letterSend: string;
  letterEdit: string;
  letterSent: string;
  letterEdited: string;
  letterTooLong: string;
  /** 12.25부터 편지 쓰기가 끝났을 때 */
  lettersClosed: string;
  /** 편지지 고르기 (이름은 화면 읽기 도구용) */
  letterPaper: string;
  paperPlain: string;
  paperSnow: string;
  paperTree: string;
  paperCandy: string;
  /** 임시 저장 */
  letterDraftRestored: string;
  letterDraftDiscard: string;
  letterDraftSaved: string;
  /** 보내는 중 연출 동안 화면 읽기 도구가 읽는 말 */
  letterSending: string;
  /** 편지함 창 (F005·F006). {n} 자리에 남은 날 */
  letterboxReceived: string;
  letterboxSent: string;
  letterLocked: string;
  letterLockedUntil: string;
  /** 편지 읽기 창의 제목. {name} = 보낸 사람 */
  letterReadTitle: string;
  /** 아직 열어 보지 않은 편지에 붙는 표시 */
  letterUnread: string;
  /** 안 읽은 편지 줄의 안내 (내용 대신 보여 줌) */
  letterTapToOpen: string;
  /** 봉투가 열리는 동안의 안내 (누르면 연출을 건너뜀) */
  letterOpenHint: string;
  letterboxEmptyReceived: string;
  letterboxEmptySent: string;
  letterEditedMark: string;
  edit: string;
  letterDelete: string;
  letterDeleteConfirm: string;
  letterDeleted: string;
  cancel: string;
  /** 캐릭터 꾸미기 창 (F016): 부위 6가지 이름 */
  partTop: string;
  partBottom: string;
  partScarf: string;
  partGloves: string;
  partShoes: string;
  partNone: string;
  customizeConfirm: string;
  customizeSaved: string;
  /** 꾸미기: 캐릭터 고르기 (여자·남자) */
  characterBase: string;
  baseGirl: string;
  baseBoy: string;
  /** 꾸미기: 모양·색 고르기 묶음 이름 */
  partShape: string;
  partColor: string;
  /** 옷 모양 이름 (모양 키 → 이름. 키는 lib/character/parts.ts의 PART_SHAPES) */
  shapeNames: Record<string, string>;
  /** 색 이름 (색 키 → 이름. 키는 lib/character/parts.ts의 PART_COLORS) */
  colorNames: Record<string, string>;
  /** 트리 장식 바꾸기 (Task 027): 창 제목 / 바꾸기 버튼 / 결과 알림
   *  (장식을 누르면 바꿀 수 있다는 안내는 11.30 사용자 요청으로 화면에서 빼고 이용 방법 3단계 설명에 넣었습니다) */
  ornamentEditTitle: string;
  ornamentEditButton: string;
  ornamentEdited: string;
  /** 2·3·4단계에서 고르는 것의 묶음 이름 (마을 진행률 50·80·100%에 하나씩 열립니다) */
  ornamentPickTitles: readonly string[];
  /** 아직 열리지 않은 탭을 눌렀을 때의 안내. {n} 자리에 열리는 진행률(%)이 들어갑니다 */
  ornamentLockedAt: string;
  /** 장식 단계 표시. {n} 자리에 1~4 */
  ornamentStage: string;
  /** 주사위 버튼(아무거나 골라 주기)의 이름 */
  ornamentShuffle: string;
  /** 종류마다 2·3·4단계에서 고르는 무늬 이름. 개수는 lib/decor/ornamentKinds.ts의 PICK_COUNTS와 같아야 합니다 */
  ornamentOptionNames: Record<string, string[][]>;
  /** 고르기 묶음 이름: 모양 / 색 */
  ornamentShape: string;
  ornamentColor: string;
  ornamentFailed: string;
  /** 장식 종류 이름 (키는 lib/decor/ornamentKinds.ts의 ORNAMENT_KINDS) */
  ornamentKindNames: Record<string, string>;
  /** 로그인 화면 (F010·F012) */
  loginWithLine: string;
  loginWithKakao: string;
  invitedTo: string;
  loginNotifyHint: string;
  /** 마을 화면의 "이용 방법" 안내 (마을에 처음 들어오면 한 번 자동으로 뜨고, 메뉴에서 다시 볼 수 있습니다) */
  howToOpen: string;
  howToTitle: string;
  howToStep1Title: string;
  howToStep1Desc: string;
  howToStep2Title: string;
  howToStep2Desc: string;
  howToStep3Title: string;
  howToStep3Desc: string;
  howToStart: string;
  howToNext: string;
  howToBack: string;
  /** 예: "3단계 중 {n}단계" (화면 읽기 도구용) */
  howToStepOf: string;
  /** 로그인 실패·취소 안내 (로그인 화면에 ?error=... 로 왔을 때) */
  loginCancelled: string;
  loginFailed: string;
  loginStateMismatch: string;
  loginConfigError: string;
  /** 주민이 아닌 마을 주소로 들어왔을 때 */
  notResidentNotice: string;
  /** 저장에 실패했을 때 (꾸미기 값 등) */
  saveFailed: string;
  /** 마을에서 쓰는 닉네임 (메뉴 줄 이름, 입력칸 이름) */
  nickname: string;
  nicknameTitle: string;
  /** 마을 만들기·초대 화면의 닉네임 입력칸 이름표 */
  nicknameLabel: string;
  nicknameDesc: string;
  nicknamePlaceholder: string;
  nicknameTooLong: string;
  nicknameConfirm: string;
  nicknameSaved: string;
  /** 편지를 저장하지 못했을 때 / 그 사람에게 이미 보낸 편지가 있을 때 */
  letterSaveFailed: string;
  /** 편지를 지우지 못했을 때 (네트워크 끊김 등) */
  letterDeleteFailed: string;
  letterAlreadySent: string;
  /** 마을 만들기 */
  createVillageFailed: string;
  creatingVillage: string;
  /** 초대 화면 */
  inviteInvalidTitle: string;
  inviteInvalidDesc: string;
  inviteCoupleFull: string;
  /** 친구 마을이 이미 가득 찼을 때 ({max} = 최대 인원) */
  inviteVillageFull: string;
  inviteJoinFailed: string;
  backToStart: string;
  /** 초대 링크 입구 */
  inviteLandingTitle: string;
  inviteEnter: string;
  /** 마을 만들기 화면 (F011·F012) */
  createVillageTitle: string;
  villageNameLabel: string;
  villageNamePlaceholder: string;
  villageNameTooLong: string;
  villageKindLabel: string;
  kindFriends: string;
  kindFriendsDesc: string;
  kindCouple: string;
  kindCoupleDesc: string;
  /** 마을 만들기: 정원(목표 인원) 고르기 */
  villageCapacityLabel: string;
  villageCapacityUnit: string;
  /** 정원은 줄일 수 없다는 경고 */
  villageCapacityWarning: string;
  villageCapacityMinus: string;
  villageCapacityPlus: string;
  createVillageButton: string;
  villageCreated: string;
  inviteLinkLabel: string;
  goCustomize: string;
  // ── 마을 목록 (F017, Task 017) ──
  villages: string;
  villageCurrent: string;
  villageResidentCount: string;
  /** 친구 마을의 인원 표시 ({n} = 지금 주민 수, {c} = 정원) */
  villageResidentCapacity: string;
  villageMyName: string;
  villageNew: string;
  villageListError: string;
  villageRetry: string;
  villageBack: string;
  villageDemoNotice: string;
};

// satisfies: "두 언어 모두 Messages 모양을 빠짐없이 지켰는지" 타입스크립트가 검사해 줍니다.
// 한쪽에만 문구를 추가하면 빨간 줄(오류)이 떠서 실수를 막아 줍니다.
const messages = {
  ja: {
    appName: "How's your Christmas",
    tagline: "手紙が届くたびに、村のツリーが育っていきます",
    close: "閉じる",
    myHouse: "わたしの家",
    villageLoading: "村の雪かき中です…",
    mailboxLabel: "{name}さんのポスト",
    mailboxSent: "送りました",
    openLetterboxPrompt: "手紙箱を見る",
    ddayLabel: "D-{n}",
    merryChristmas: "Merry Christmas",
    untilChristmas: "クリスマスまで",
    progressAria: "進行度",
    gaugeTitle: "ツリーの飾りつけ",
    gaugeHint: "飾りをタップすると、村のどこにあるか光ります",
    gaugeLocked: "まだ",
    gaugeSecret: "なにが飾られるかはお楽しみ",
    tapHint: "行きたい場所をタップすると歩きます",
    treeView: "ツリー全体を見る",
    treeShort: "ツリー",
    backShort: "村へ",
    backToVillage: "村にもどる",
    letterbox: "手紙箱",
    customize: "着せ替え",
    invite: "招待",
    menu: "メニュー",
    writeLetterTitle: "{name}さんへ手紙を書く",
    inviteCopied: "招待リンクをコピーしました。グループLINEに貼ってください",
    inviteCopyFailed: "コピーできませんでした。リンクを長押ししてコピーしてください",
    menuHint: "友だちの招待はメニューからできます",
    inviteCopyButton: "リンクをコピー",
    logout: "ログアウト",
    skyMode: "空",
    skyDay: "朝",
    skyNight: "夜",
    language: "言語",
    appComingSoon: "アプリは近日公開予定です",
    devLevel: "進み具合",
    decorLevelUpTitle: "ツリーが{n}%まで育ちました",
    decorNewLabel: "新しい飾り",
    decorOrnamentAdded: "飾りが追加されました。",
    revisitOrnament: "留守の間に新しい飾りがつきました",
    revisitOrnamentMore: "ほか{n}つ",
    revisitUnlock: "手紙を開けられるようになりました！",
    decorNames: [
      "街灯のライト",
      "ツリーの飾り",
      "ツリーのライト",
      "ツリーの飾りがふえる",
      "おうちの飾り・屋根のライト・飾りにもよう",
      "ツリーの飾りがいっぱいに",
      "ルドルフのそり",
      "オーナメントがグレードアップ",
      "金色のライト",
      "大きな星と花火・飾りが完成",
    ],
    letterTo: "{name}さんへ",
    letterFrom: "{name}より",
    letterInputPlaceholder: "今年ありがとうと思ったことから書いてみてください",
    letterLockNote: "この手紙は12月25日に開けられます",
    letterSend: "ポストに入れる",
    letterEdit: "書き直す",
    letterSent: "手紙をポストに入れました。12月25日に届きます",
    letterEdited: "手紙を書き直しました",
    letterTooLong: "{max}文字まで書けます",
    lettersClosed: "今年のポストはもう閉まりました",
    letterPaper: "便せん",
    paperPlain: "クリーム",
    paperSnow: "雪",
    paperTree: "ツリー",
    paperCandy: "キャンディ",
    letterDraftRestored: "書きかけの手紙を開きました",
    letterDraftDiscard: "最初から",
    letterDraftSaved: "書きかけの手紙を保存しておきました",
    letterSending: "手紙をポストに入れています…",
    letterboxReceived: "もらった手紙",
    letterboxSent: "送った手紙",
    letterLocked: "ひみつの手紙",
    letterLockedUntil: "12月25日に開きます・あと{n}日",
    letterReadTitle: "{name}からの手紙",
    letterUnread: "未開封",
    letterTapToOpen: "タップして開けてみましょう",
    letterOpenHint: "タップするとすぐに開きます",
    letterboxEmptyReceived: "まだ手紙は届いていません",
    letterboxEmptySent: "まだ手紙を送っていません。友だちの家のポストに、最初の1通を入れてみませんか？",
    letterEditedMark: "編集済み",
    edit: "編集",
    letterDelete: "削除",
    letterDeleteConfirm: "この手紙を削除しますか?",
    letterDeleted: "手紙を削除しました",
    cancel: "キャンセル",
    partTop: "トップス",
    partBottom: "ボトムス",
    partScarf: "マフラー",
    partGloves: "手袋",
    partShoes: "くつ",
    partNone: "なし",
    customizeConfirm: "これにする",
    customizeSaved: "着がえました",
    characterBase: "キャラクター",
    baseGirl: "女の子",
    baseBoy: "男の子",
    partShape: "かたち",
    partColor: "いろ",
    shapeNames: {
      cardigan: "カーディガン",
      sweater: "ニットセーター",
      puffer: "ダウンジャケット",
      hoodie: "パーカー",
      santa: "サンタ服",
      skirt: "プリーツスカート",
      shorts: "ショートパンツ",
      pants: "ロングパンツ",
      mitten: "ミトン",
      knit: "ニット手袋",
      muffler: "マフラー",
      loafer: "ローファー",
      boots: "ファーブーツ",
      sneaker: "スニーカー",
    },
    colorNames: {
      red: "赤",
      pink: "ピンク",
      yellow: "黄色",
      green: "緑",
      sky: "水色",
      navy: "紺",
      purple: "紫",
      brown: "茶色",
      cream: "クリーム",
      black: "黒",
    },
    ornamentEditTitle: "飾りをかえる",
    ornamentEditButton: "この飾りにする",
    ornamentEdited: "飾りをかえました",
    ornamentPickTitles: ["もよう", "かざり", "しあげ"],
    ornamentLockedAt: "村が{n}%になるとひらきます",
    ornamentStage: "レベル{n}",
    ornamentShuffle: "おまかせでえらぶ",
    ornamentOptionNames: {
      bauble: [["水玉もよう", "しましま"], ["金の星もよう", "雪の花もよう"], ["タータンチェック", "北欧ニットもよう"]],
      yellow_bell: [["太い横ライン", "たてじま"], ["リボン", "もみの枝と実"], ["さげた金の星", "さげた金の玉"]],
      stocking: [["しましま", "水玉もよう"], ["キャンディとプレゼント", "くまのぬいぐるみ"], ["金の星", "金の玉と金のふち"]],
      candy_cane: [["クロスした2本", "ハートの2本"], ["リボン", "もみの枝と実"], ["金の星", "金の玉"]],
      snowflake: [["枝つきの結晶", "六角の結晶"], ["宝石の先", "星の先"], ["金の星", "金のビーズ"]],
      cookie: [["ボタンとほっぺ", "アイシングの波"], ["サンタの服", "女の子の服", "冬の服"], ["星のステッキ", "金のプレゼント"]],
    },
    ornamentShape: "形",
    ornamentColor: "色",
    ornamentFailed: "うまくいきませんでした。もう一度お試しください",
    ornamentKindNames: {
      bauble: "ボール",
      yellow_bell: "ベル",
      stocking: "くつした",
      candy_cane: "キャンディケイン",
      snowflake: "雪の結晶",
      cookie: "クッキー",
    },
    loginWithLine: "LINEではじめる",
    loginWithKakao: "カカオではじめる",
    invitedTo: "「{name}」に招待されました",
    loginNotifyHint: "また来ると、新しい飾りや手紙のお知らせが見られます",
    howToOpen: "遊び方",
    howToTitle: "How's your Christmas の遊び方",
    howToStep1Title: "友だちを村に招待する",
    howToStep1Desc: "メニューの招待リンクを送ると、友だちの家が村に建ちます",
    howToStep2Title: "ポストに手紙を入れる",
    howToStep2Desc: "友だちの家の前のポストまで歩いて、手紙を書きます。手紙は12月25日に開けられます",
    howToStep3Title: "みんなでツリーを飾る",
    howToStep3Desc: "手紙が集まるほど、村の大きなツリーに飾りがひとつずつ増えます。ツリーの飾りをタップすると、形や色をかえられます",
    howToStart: "はじめる",
    howToNext: "次へ",
    howToBack: "戻る",
    howToStepOf: "3ステップ中 {n}",
    loginCancelled: "ログインをキャンセルしました",
    loginFailed: "ログインできませんでした。もう一度やってみてください",
    loginStateMismatch: "ログイン中に問題が起きました。最初からやり直してください",
    loginConfigError: "ただいまログインを修理中です。少ししてからまた来てください",
    notResidentNotice: "この村には住民だけが入れます。招待リンクから入ってください",
    saveFailed: "保存できませんでした。もう一度押してください",
    nickname: "ニックネーム",
    nicknameTitle: "この村で使う名前",
    nicknameLabel: "この村で使うニックネーム",
    nicknameDesc: "友だちに見える名前です。メニューからいつでも変えられます",
    nicknamePlaceholder: "ニックネームを入力",
    nicknameTooLong: "{max}文字以内で入力してください",
    nicknameConfirm: "この名前にする",
    nicknameSaved: "ニックネームを保存しました",
    letterSaveFailed: "手紙が保存されませんでした。書いた内容は残っているので、もう一度入れてください",
    letterDeleteFailed: "手紙を消せませんでした。少ししてからもう一度やってみてください",
    letterAlreadySent: "この友だちにはもう手紙を送っています。手紙箱で書き直せます",
    createVillageFailed: "村を作れませんでした。もう一度やってみてください",
    creatingVillage: "村をつくっています…",
    inviteInvalidTitle: "この招待リンクは使えません",
    inviteInvalidDesc: "リンクが間違っているか、村がなくなったようです。招待してくれた人にもう一度聞いてみてください",
    inviteCoupleFull: "この村はふたりだけの村で、もう満員です",
    inviteVillageFull: "{max}人がそろって、空き家がありません",
    inviteJoinFailed: "村に入れませんでした。もう一度やってみてください",
    backToStart: "はじめの画面へ",
    inviteLandingTitle: "村への招待が届きました",
    inviteEnter: "この村に入る",
    createVillageTitle: "村をつくる",
    villageNameLabel: "村の名前",
    villageNamePlaceholder: "例:大学のなかま",
    villageNameTooLong: "{max}文字以内で入力してください",
    villageKindLabel: "村の種類",
    kindFriends: "友だちの村",
    kindFriendsDesc: "定員を決めて、みんなで手紙を送り合います",
    kindCouple: "カップルの村",
    kindCoupleDesc: "ふたりだけの村です。質問と手紙でツリーを飾ります",
    villageCapacityLabel: "定員",
    villageCapacityUnit: "人",
    villageCapacityWarning: "定員はあとから減らせません。定員がそろうとツリーが完成するので、実際に集まる人数で決めてください。それより多く入った場合は、定員が自動で増えます。",
    villageCapacityMinus: "1人減らす",
    villageCapacityPlus: "1人増やす",
    createVillageButton: "村をつくる",
    villageCreated: "村ができました!",
    inviteLinkLabel: "招待リンク",
    goCustomize: "キャラクターを着せ替える",
    villages: "村のリスト",
    villageCurrent: "いまここ",
    villageResidentCount: "{n}人",
    villageResidentCapacity: "{n}人 / 定員{c}人",
    villageMyName: "わたしの名前: {name}",
    villageNew: "新しい村をつくる",
    villageListError: "村のリストを読み込めませんでした",
    villageRetry: "もう一度読み込む",
    villageBack: "村にもどる",
    villageDemoNotice: "おためしの村からは、ほかの村へ移動できません",
  },
  ko: {
    appName: "How's your Christmas",
    tagline: "편지가 쌓일수록 우리 마을 트리가 자라요",
    close: "닫기",
    myHouse: "내 집",
    villageLoading: "마을에 쌓인 눈 치우는 중…",
    mailboxLabel: "{name}님의 우체통",
    mailboxSent: "보냄",
    openLetterboxPrompt: "편지함 보기",
    ddayLabel: "D-{n}",
    merryChristmas: "Merry Christmas",
    untilChristmas: "크리스마스까지",
    progressAria: "진행률",
    gaugeTitle: "장식 모으기",
    gaugeHint: "장식을 누르면 마을 어디에 달렸는지 보여 줘요",
    gaugeLocked: "아직",
    gaugeSecret: "무엇이 달릴지는 비밀이에요",
    tapHint: "가고 싶은 곳을 누르면 걸어가요",
    treeView: "트리 전체 보기",
    treeShort: "트리",
    backShort: "마을로",
    backToVillage: "마을로 돌아가기",
    letterbox: "편지함",
    customize: "꾸미기",
    invite: "초대",
    menu: "메뉴",
    writeLetterTitle: "{name}님께 편지 쓰기",
    inviteCopied: "초대 링크를 복사했어요.",
    inviteCopyFailed: "복사하지 못했어요. 링크를 길게 눌러 복사해 주세요",
    menuHint: "친구 초대는 메뉴에서 할 수 있어요",
    inviteCopyButton: "링크 복사",
    logout: "로그아웃",
    skyMode: "하늘",
    skyDay: "아침",
    skyNight: "밤",
    language: "언어",
    appComingSoon: "앱도 곧 나와요",
    devLevel: "진행률",
    decorLevelUpTitle: "{n}% 달성!",
    decorNewLabel: "새 장식",
    decorOrnamentAdded: "장식이 추가되었습니다.",
    revisitOrnament: "새로운 장식이 달렸어요",
    revisitOrnamentMore: "외 {n}개",
    revisitUnlock: "이제 편지를 열어 볼 수 있어요!",
    decorNames: [
      "가로등 전구 줄",
      "트리 장식",
      "트리 전구 줄",
      "트리 장식 더 달기",
      "집 장식 · 지붕 전구 줄 · 장식 무늬",
      "트리 장식 가득",
      "루돌프 썰매",
      "오너먼트 업그레이드",
      "금빛 전구 줄",
      "대왕별과 폭죽 · 장식 완성",
    ],
    letterTo: "{name}님께",
    letterFrom: "{name} 드림",
    letterInputPlaceholder: "올해 고마웠던 일부터 적어 봐도 좋아요",
    letterLockNote: "이 편지는 12월 25일에 열려요",
    letterSend: "우체통에 넣기",
    letterEdit: "고치기",
    letterSent: "편지를 넣었어요. 12월 25일에 배달돼요",
    letterEdited: "편지를 고쳤어요",
    letterTooLong: "{max}자까지 쓸 수 있어요",
    lettersClosed: "올해 우체통은 문을 닫았어요",
    letterPaper: "편지지",
    paperPlain: "크림",
    paperSnow: "눈",
    paperTree: "트리",
    paperCandy: "사탕",
    letterDraftRestored: "쓰던 편지를 불러왔어요",
    letterDraftDiscard: "처음부터",
    letterDraftSaved: "쓰던 편지를 저장해 뒀어요",
    letterSending: "편지를 우체통에 넣는 중…",
    letterboxReceived: "받은 편지",
    letterboxSent: "보낸 편지",
    letterLocked: "잠긴 편지",
    letterLockedUntil: "12월 25일에 열려요 (D-{n})",
    letterReadTitle: "{name}의 편지",
    letterUnread: "안 읽음",
    letterTapToOpen: "눌러서 열어 보세요",
    letterOpenHint: "누르면 바로 열려요",
    letterboxEmptyReceived: "아직 받은 편지가 없어요",
    letterboxEmptySent: "아직 보낸 편지가 없어요. 친구 집 앞 우체통에 첫 편지를 넣어 볼까요?",
    letterEditedMark: "수정됨",
    edit: "수정",
    letterDelete: "삭제",
    letterDeleteConfirm: "이 편지를 지울까요?",
    letterDeleted: "편지를 지웠어요",
    cancel: "취소",
    partTop: "상의",
    partBottom: "하의",
    partScarf: "목도리",
    partGloves: "장갑",
    partShoes: "신발",
    partNone: "없음",
    customizeConfirm: "확인",
    customizeSaved: "옷을 갈아입었어요",
    characterBase: "캐릭터",
    baseGirl: "여자",
    baseBoy: "남자",
    partShape: "모양",
    partColor: "색",
    shapeNames: {
      cardigan: "가디건",
      sweater: "니트 스웨터",
      puffer: "패딩 점퍼",
      hoodie: "후드티",
      santa: "산타 옷",
      skirt: "주름치마",
      shorts: "반바지",
      pants: "긴바지",
      mitten: "털 벙어리장갑",
      knit: "니트 장갑",
      muffler: "목도리",
      loafer: "구두",
      boots: "털 부츠",
      sneaker: "운동화",
    },
    colorNames: {
      red: "빨강",
      pink: "분홍",
      yellow: "노랑",
      green: "초록",
      sky: "하늘",
      navy: "남색",
      purple: "보라",
      brown: "갈색",
      cream: "크림",
      black: "검정",
    },
    ornamentEditTitle: "장식 바꾸기",
    ornamentEditButton: "이 장식으로 바꾸기",
    ornamentEdited: "장식을 바꿨어요",
    ornamentPickTitles: ["무늬", "꾸미기", "마무리"],
    ornamentLockedAt: "마을이 {n}%가 되면 열려요",
    ornamentStage: "{n}단계",
    ornamentShuffle: "아무거나 골라 주기",
    ornamentOptionNames: {
      bauble: [["물방울 무늬", "줄무늬"], ["금별 무늬", "눈꽃 무늬"], ["타탄 체크", "북유럽 뜨개 무늬"]],
      yellow_bell: [["넓은 가로 띠", "세로 줄무늬"], ["리본", "솔가지와 열매"], ["매단 금색 별", "매단 금 방울"]],
      stocking: [["줄무늬", "물방울 무늬"], ["사탕과 선물", "곰 인형"], ["금색 별", "금 방울과 금 테두리"]],
      candy_cane: [["엇갈린 두 자루", "하트 두 자루"], ["리본", "솔가지와 열매"], ["금색 별", "금 방울"]],
      snowflake: [["곁가지 눈꽃", "육각 눈꽃"], ["보석 끝", "별 끝"], ["금색 별", "금 구슬"]],
      cookie: [["단추와 볼 터치", "아이싱 물결"], ["산타 옷", "소녀 옷", "겨울옷"], ["별 지팡이", "금색 선물"]],
    },
    ornamentShape: "모양",
    ornamentColor: "색",
    ornamentFailed: "잘 안 됐어요. 다시 시도해 주세요",
    ornamentKindNames: {
      bauble: "방울",
      yellow_bell: "종",
      stocking: "양말",
      candy_cane: "지팡이 사탕",
      snowflake: "눈송이",
      cookie: "쿠키",
    },
    loginWithLine: "LINE으로 시작하기",
    loginWithKakao: "카카오로 시작하기",
    invitedTo: "{name} 마을에서 초대가 왔어요",
    loginNotifyHint: "다시 들어오면 새 장식과 편지 소식을 알려 드려요",
    howToOpen: "이용 방법",
    howToTitle: "How's your Christmas 이용 방법",
    howToStep1Title: "친구를 마을에 초대하기",
    howToStep1Desc: "메뉴에서 초대 링크를 보내면 마을에 친구 집이 생겨요",
    howToStep2Title: "우체통에 편지 넣기",
    howToStep2Desc: "친구 집 앞 우체통까지 걸어가서 편지를 써요. 편지는 12월 25일에 열어 볼 수 있어요",
    howToStep3Title: "함께 트리 꾸미기",
    howToStep3Desc: "편지가 모일수록 마을의 대왕 트리에 장식이 하나씩 늘어나요. 트리에 달린 장식을 누르면 모양과 색을 바꿀 수 있어요",
    howToStart: "시작하기",
    howToNext: "다음",
    howToBack: "이전",
    howToStepOf: "3단계 중 {n}단계",
    loginCancelled: "로그인을 취소했어요",
    loginFailed: "로그인하지 못했어요. 다시 시도해 주세요",
    loginStateMismatch: "로그인 확인에 실패했어요. 다시 시도해 주세요",
    loginConfigError: "로그인 설정에 문제가 있어요. 잠시 뒤 다시 시도해 주세요",
    notResidentNotice: "이 마을은 주민만 들어갈 수 있어요. 초대 링크로 들어와 주세요",
    saveFailed: "저장하지 못했어요. 다시 시도해 주세요",
    nickname: "닉네임",
    nicknameTitle: "이 마을에서 쓸 닉네임",
    nicknameLabel: "이 마을에서 쓸 닉네임",
    nicknameDesc: "친구들에게 보이는 이름이에요. 메뉴에서 언제든 바꿀 수 있어요",
    nicknamePlaceholder: "닉네임을 입력해 주세요",
    nicknameTooLong: "{max}자 이내로 입력해 주세요",
    nicknameConfirm: "이 이름으로 할게요",
    nicknameSaved: "닉네임을 저장했어요",
    letterSaveFailed: "편지를 보내지 못했어요. 다시 시도해 주세요",
    letterDeleteFailed: "편지가 지워지지 않았어요. 잠시 뒤에 시도해 주세요",
    letterAlreadySent: "이 친구에게는 이미 편지를 보냈어요. 편지함에서 고칠 수 있어요",
    createVillageFailed: "마을을 만들지 못했어요. 다시 시도해 주세요",
    creatingVillage: "마을 짓는 중…",
    inviteInvalidTitle: "사용할 수 없는 초대 링크예요",
    inviteInvalidDesc: "링크가 잘못됐거나 마을이 없어진 것 같아요. 초대해 준 사람에게 다시 물어봐 주세요",
    inviteCoupleFull: "이 마을은 둘만의 마을이라 이미 가득 찼어요",
    inviteVillageFull: "{max}명이 다 모여서 빈 집이 없어요",
    inviteJoinFailed: "마을에 들어가지 못했어요. 다시 시도해 주세요",
    backToStart: "처음 화면으로",
    inviteLandingTitle: "마을 초대장이 도착했어요",
    inviteEnter: "이 마을에 들어가기",
    createVillageTitle: "마을 만들기",
    villageNameLabel: "마을 이름",
    villageNamePlaceholder: "예: 대학 동기 모임",
    villageNameTooLong: "{max}자 이내로 입력해 주세요",
    villageKindLabel: "마을 종류",
    kindFriends: "친구 마을",
    kindFriendsDesc: "정원을 정하고 서로 편지를 주고받아요",
    kindCouple: "커플 마을",
    kindCoupleDesc: "둘만의 마을. 질문과 편지로 트리를 꾸며요",
    villageCapacityLabel: "정원",
    villageCapacityUnit: "명",
    villageCapacityWarning: "정원은 나중에 줄일 수 없어요. 정원이 다 모여야 트리가 완성되니, 실제로 함께할 인원으로 정해 주세요. 더 많은 친구가 들어오면 정원은 자동으로 늘어나요.",
    villageCapacityMinus: "한 명 줄이기",
    villageCapacityPlus: "한 명 늘리기",
    createVillageButton: "마을 만들기",
    villageCreated: "마을이 만들어졌어요!",
    inviteLinkLabel: "초대 링크",
    goCustomize: "캐릭터 꾸미러 가기",
    villages: "마을 목록",
    villageCurrent: "지금 여기",
    villageResidentCount: "{n}명",
    villageResidentCapacity: "{n}명 / 정원 {c}명",
    villageMyName: "내 이름: {name}",
    villageNew: "새 마을 만들기",
    villageListError: "마을 목록을 불러오지 못했어요",
    villageRetry: "다시 불러오기",
    villageBack: "마을로 돌아가기",
    villageDemoNotice: "연습용 마을에서는 이동할 수 없어요",
  },
} satisfies Record<Locale, Messages>;

/**
 * 기본 언어. 언어를 고르는 방식은 아직 정해지지 않았습니다(로드맵 D-17).
 * 그때까지는 PRD 가정 22("한국어가 아니면 주 타깃인 일본어")에 따라 일본어로 둡니다.
 */
export const DEFAULT_LOCALE: Locale = "ja";

/** 언어 고르기 버튼에 쓰는 이름 (각 언어를 그 언어로 표기) */
export const LOCALE_NAMES: Record<Locale, string> = { ja: "日本語", ko: "한국어" };

/** 원하는 언어의 문구 묶음을 꺼냅니다. 예: getMessages("ko").tagline */
export function getMessages(locale: Locale = DEFAULT_LOCALE): Messages {
  return messages[locale];
}
