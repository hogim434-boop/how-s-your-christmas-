// 여러 문장으로 된 문구를 문장 단위로 나누는 도우미입니다. (12.5 사용자 요청)
//
// 💡 왜 필요한가요?
//    「まだ手紙を送っていません。友達の家のポストに、最初の1通を入れてみませんか？」처럼 두 문장짜리 문구가
//    화면 폭을 넘으면, 브라우저는 둘째 문장 한가운데("最初の / 1通を…")에서 줄을 바꿉니다. 읽기가 불편합니다.
//
// 💡 어떻게 하나요?
//    문장마다 따로 묶어(components/ui/Sentences.tsx) "덩어리"로 그립니다.
//    - 한 줄에 다 들어가면 → 지금처럼 한 줄
//    - 넘치면 → 다음 문장이 통째로 다음 줄로 내려감 (문장이 끝난 자리에서 줄이 바뀜)
//
// 💡 문장 끝으로 보는 곳
//    - 일본어: 。！？ 뒤 (바로 뒤에 붙은 닫는 괄호·말마디 표시(폭 0 칸)까지 그 문장에 포함)
//    - 한국어·영어: . ! ? 뒤에 띄어쓰기가 있을 때 (그 띄어쓰기는 문장 사이 간격으로 남김)

/** 나눈 한 문장. gap은 이 문장 앞에 있던 띄어쓰기(첫 문장·일본어는 빈 글자) */
export interface SentencePart {
  gap: string;
  text: string;
}

// 일본어 문장 끝: 。！？(여러 개 연달아도 됨) + 뒤에 붙는 닫는 괄호·폭 0 칸
const JA_END = /[。！？]+[」』）)​]*/y;
// 한국어·영어 문장 끝: . ! ? 뒤 띄어쓰기
const LATIN_END = /[.!?]+(\s+)/y;

/** 문구를 문장 단위로 나눕니다. 문장이 하나뿐이면 한 칸짜리 배열 */
export function splitSentences(text: string): SentencePart[] {
  const parts: SentencePart[] = [];
  let start = 0;
  let gap = "";
  let i = 0;
  while (i < text.length) {
    JA_END.lastIndex = i;
    const ja = JA_END.exec(text);
    if (ja) {
      const end = i + ja[0].length;
      // 뒤에 글자가 더 남아 있을 때만 나눕니다 (맨 끝 「。」에서는 나누지 않음)
      if (end < text.length) {
        parts.push({ gap, text: text.slice(start, end) });
        start = end;
        gap = "";
      }
      i = end;
      continue;
    }
    LATIN_END.lastIndex = i;
    const latin = LATIN_END.exec(text);
    if (latin) {
      const end = i + latin[0].length;
      const spaceStart = end - latin[1].length;
      if (end < text.length) {
        parts.push({ gap, text: text.slice(start, spaceStart) });
        start = end;
        gap = latin[1];
      }
      i = end;
      continue;
    }
    i += 1;
  }
  parts.push({ gap, text: text.slice(start) });
  return parts;
}
