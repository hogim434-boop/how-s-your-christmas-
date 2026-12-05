// 여러 문장으로 된 문구를 "문장 덩어리"로 그리는 부품입니다. (12.5 사용자 요청)
// 한 줄에 다 들어가면 그대로 한 줄, 넘치면 문장이 끝난 자리에서 줄이 바뀝니다.
// 나누는 규칙은 i18n/sentences.ts 에 있습니다.
//
// 💡 inline-block: 글자처럼 옆으로 이어 놓이지만, 안쪽 내용은 한 덩어리로 다뤄집니다.
//    그래서 다음 문장이 들어갈 자리가 모자라면, 문장 중간이 아니라 문장 통째로 다음 줄로 내려갑니다.
//    max-w-full: 한 문장이 한 줄보다 길면 그 문장 안에서는 평소처럼 줄이 바뀝니다.
//
// 사용 예: <p><Sentences text={t.letterboxEmptySent} /></p>

import { Fragment } from "react";
import { splitSentences } from "@/i18n/sentences";

// 일본어처럼 문장 사이에 띄어쓰기가 없을 때 넣는 "여기서 줄 바꿔도 돼" 표시 (폭 0 칸)
const ZERO_WIDTH_BREAK = "​";

export function Sentences({ text }: { text: string }) {
  const parts = splitSentences(text);
  // 한 문장이면 감싸지 않고 글자 그대로 (화면 모양이 지금과 똑같음)
  if (parts.length < 2) return text;
  return parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 && (part.gap || ZERO_WIDTH_BREAK)}
      <span className="inline-block max-w-full">{part.text}</span>
    </Fragment>
  ));
}
