// 인스타그램 모양 아이콘 (둥근 네모 + 가운데 동그라미 + 오른쪽 위 작은 점)
// lucide-react 1.x는 상표 문제로 브랜드 아이콘을 뺐기 때문에 SVG로 직접 그립니다.
// 다른 lucide 아이콘처럼 className(크기)·색(currentColor = 글자색을 따라감)으로 꾸밀 수 있습니다.

import type { SVGProps } from "react";

export function InstagramIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.25" />
      {/* 오른쪽 위 작은 점: 선이 아니라 칠한 동그라미 */}
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}
