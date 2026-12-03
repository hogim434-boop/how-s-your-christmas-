// 일본어 문구가 낱말 중간에서 줄이 바뀌지 않게, "말마디(文節)" 경계에 보이지 않는 줄바꿈 자리를 넣는 도우미입니다. (12.3)
//
// 💡 왜 필요한가요?
//    일본어는 띄어쓰기가 없어서, 브라우저는 보통 글자 하나하나 어디서든 줄을 바꿉니다.
//    그래서 "グルー / プLINE"처럼 낱말이 두 동강 나 읽기 불편해집니다.
//    크롬은 CSS `word-break: auto-phrase`로 알아서 말마디 단위로 바꿔 주지만, 아이폰 사파리는 이 기능이 없습니다.
//
// 💡 어떻게 하나요?
//    1) 문구 속 말마디 경계에 "폭 0 칸(​, Zero Width Space)"을 넣습니다. 눈에 보이지 않는 "여기서 줄 바꿔도 돼" 표시입니다.
//    2) globals.css에서 일본어 화면을 `word-break: keep-all`로 두어, 그 표시가 있는 곳에서만 줄이 바뀌게 합니다.
//       (한 말마디가 한 줄보다 길면 overflow-wrap 덕분에 그때만 중간에서 바뀝니다)
//
// 💡 말마디를 어떻게 찾나요? (사전 없이 글자 종류만 보는 간단한 규칙)
//    일본어 말마디는 대개 "한자·가타카나·영어로 된 알맹이 + 뒤에 붙는 히라가나(조사·어미)" 모양입니다.
//    예: 招待リンクを / コピーしました。 / グループLINEに / 貼り付けて / 送ってください
//    그래서 "히라가나 뒤에 한자·가타카나·영어가 새로 시작하는 곳"과 "。、！？ 같은 문장 부호 뒤"를 경계로 봅니다.
//    ⚠️ 서버와 폰에서 결과가 똑같아야 하므로(다르면 화면이 한 번 깜빡이며 다시 그려짐) 브라우저 기능 없이 글자 종류만 봅니다.

/** 보이지 않는 줄바꿈 자리 표시 */
const BREAK = "​";

type Kind = "hira" | "word" | "punct" | "open" | "other";

/** 글자 종류 나누기 */
function kindOf(ch: string): Kind {
  // 히라가나 (ー는 "ありがとー"처럼 앞 글자에 붙는 장음이라 앞 글자 종류를 따르도록 아래에서 따로 처리)
  if (/[ぁ-ゟ]/.test(ch)) return "hira";
  // 한자·가타카나·영어·숫자·{자리표시자}: 말마디의 "알맹이"가 되는 글자
  if (/[一-鿿㐀-䶿゠-ヿｦ-ﾟ々〆A-Za-z0-9０-９Ａ-Ｚａ-ｚ{}_]/.test(ch)) return "word";
  // 여는 괄호: 바로 뒤 글자와 붙어 있어야 합니다
  if (/[「『（(【〈《［\[“‘]/.test(ch)) return "open";
  // 문장 부호·닫는 괄호: 이 글자 뒤에서는 줄을 바꿔도 됩니다
  if (/[、。，．！？!?」』）)】〉》］\]”’…・:：]/.test(ch)) return "punct";
  return "other";
}

/** 한자 뒤에 히라가나 한 글자만 오면 "조사"인지 보는 글자들 (그 밖의 한 글자는 送り仮名라서 붙여 둡니다. 예: 貼り付け) */
const PARTICLES = new Set(["を", "に", "が", "は", "で", "と", "も", "へ", "の", "や"]);

/** 일본어 문장 하나에 말마디 경계 표시를 넣습니다. 예: "招待リンクをコピーしました" → "招待リンクを​コピーしました" */
export function insertJaBreaks(text: string): string {
  const chars = Array.from(text);
  let out = "";
  // 바로 앞까지 이어진 히라가나 묶음(길이)과, 그 묶음 바로 앞 글자의 종류
  let hiraRun = "";
  let beforeRun: Kind | "start" = "start";
  let prev: Kind | "start" = "start";
  let lastChar = "";

  for (const ch of chars) {
    let kind = kindOf(ch);
    // 장음(ー)은 가타카나 안에서는 알맹이, 히라가나 뒤에서는 히라가나처럼 취급
    if (ch === "ー" && prev === "hira") kind = "hira";

    let canBreak = false;
    if (prev === "punct" && kind !== "punct") {
      // 문장 부호 뒤: 새 말마디 시작
      // 단, 닫는 괄호 뒤 히라가나는 조사라서 붙여 둡니다 (예: 「村」に → "に"만 다음 줄로 가지 않게)
      canBreak = !(kind === "hira" && /[」』）)】〉》］\]”’]/.test(lastChar));
    } else if ((kind === "word" || kind === "open") && prev === "hira") {
      // 히라가나 뒤에 알맹이가 새로 시작
      const single = hiraRun.length === 1;
      if (single && beforeRun === "word" && !PARTICLES.has(hiraRun)) {
        canBreak = false; // 貼り付け, 受け取り처럼 한 낱말 안의 送り仮名
      } else if (single && beforeRun !== "word" && (hiraRun === "お" || hiraRun === "ご")) {
        canBreak = false; // お手紙, ご招待처럼 맨 앞의 높임 접두사
      } else {
        canBreak = true;
      }
    } else if (kind === "open" && prev !== "start" && prev !== "open") {
      // 여는 괄호 앞
      canBreak = true;
    }

    if (canBreak) {
      // "…のお手紙"처럼 히라가나 묶음 끝이 お/ご면, 그 앞에서 끊어야 "お手紙"가 한 덩어리로 남습니다
      if (prev === "hira" && hiraRun.length > 1 && /[おご]$/.test(hiraRun) && kind === "word") {
        out = out.slice(0, -1) + BREAK + out.slice(-1);
      } else {
        out += BREAK;
      }
    }
    out += ch;

    if (kind === "hira") {
      if (prev !== "hira") {
        hiraRun = "";
        beforeRun = prev;
      }
      hiraRun += ch;
    }
    // 띄어쓰기는 원래 줄바꿈 자리라 앞뒤를 새로 시작한 것으로 봅니다
    prev = ch === " " || ch === "　" ? "start" : kind;
    lastChar = ch;
  }
  return out;
}

/** 문구 묶음 안의 모든 글자(객체·배열 속까지)에 경계 표시를 넣은 복사본을 만듭니다 */
export function withJaBreaks<T>(value: T): T {
  if (typeof value === "string") return insertJaBreaks(value) as T;
  if (Array.isArray(value)) return value.map((v) => withJaBreaks(v)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withJaBreaks(v)])) as T;
  }
  return value;
}
