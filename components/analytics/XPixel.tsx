// X(트위터) 광고 픽셀의 기본 코드입니다. 모든 페이지에서 "방문"을 X에 알립니다.
//
// 💡 왜 붙이나요?
//    - X 광고를 보고 들어온 사람이 실제로 사이트에 왔는지, 마을까지 만들었는지 광고 관리자에서 볼 수 있습니다
//    - X가 "끝까지 쓰는 사람"과 비슷한 사람에게 광고를 더 보여 줍니다
//    - 픽셀이 작동하면 X가 광고 크레딧(¥8,000)을 줍니다 (12.3 기준)
//
// 💡 운영 주소(howsyourchristmas.com)에서만 켜집니다.
//    내 컴퓨터(npm run dev)나 홍보 영상 촬영(localhost)에서는 X로 아무것도 보내지 않습니다.
//
// 💡 Script(next/script): 바깥 스크립트를 페이지 그리기를 방해하지 않게 나중에 불러 오는 Next.js 부품입니다.
//    afterInteractive = 화면이 움직일 준비가 된 뒤에 불러옵니다.

import Script from "next/script";

/** X 광고 관리자의 픽셀 번호 (Events manager → X Pixel 옆에 보이는 값) */
const X_PIXEL_ID = "rllcx";

export function XPixel() {
  return (
    <Script id="x-pixel" strategy="afterInteractive">
      {`if (location.hostname.endsWith("howsyourchristmas.com")) {
!function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);
},s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',
a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');
twq('config','${X_PIXEL_ID}');
}`}
    </Script>
  );
}
