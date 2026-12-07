// 첫 화면 "도착" 기록입니다. (12.8, 마이그레이션 37)
//
// 💡 왜 따로 있나요?
//    첫 화면 기록(landing_view, LoginScreen.tsx)은 화면 준비(React 연결)가 끝난 뒤에야 보내집니다.
//    측정해 보니 느린 인터넷에서는 그때까지 4초쯤 걸려서, 하얀 화면이나 버튼 없는 화면을 보다가 떠난 사람은 아예 세어지지 않았습니다.
//    그래서 HTML이 도착하자마자 도는 아주 작은 스크립트로 "도착"을 먼저 기록합니다.
//    도착 수와 첫 화면 수를 비교하면 "화면이 뜨기도 전에 떠난 사람"이 몇 명인지 알 수 있습니다.
//
// 💡 이 부품은 서버에서만 그려지는 부품이라, 휴대폰이 React 프로그램을 받기 전에 스크립트가 실행됩니다.
//    React 프로그램을 쓸 수 없어서 lib/start/funnelLog.ts와 같은 일을 평범한 자바스크립트로 다시 적었습니다.
//    - 브라우저 표 이름 "hyc-visitor"는 lib/village/inviteLog.ts의 VISITOR_KEY와 같아야 합니다 (같은 사람으로 세기 위해)
//    - 초대 링크·로그인 안내로 온 방문은 세지 않습니다 (landing_view와 같은 조건)

const SCRIPT = `(function(){try{
if(/[?&](invite|next|error|notice)=/.test(location.search))return;
var k=null;try{k=localStorage.getItem("hyc-visitor")}catch(e){}
if(!k){k=(self.crypto&&crypto.randomUUID)?crypto.randomUUID():(Date.now().toString(36)+Math.random().toString(36).slice(2));try{localStorage.setItem("hyc-visitor",k)}catch(e){}}
var b=JSON.stringify({step:"page_arrive",visitor:k});
var ok=navigator.sendBeacon&&navigator.sendBeacon("/api/start-log",new Blob([b],{type:"application/json"}));
if(!ok&&self.fetch)fetch("/api/start-log",{method:"POST",body:b,keepalive:true,headers:{"Content-Type":"application/json"}}).catch(function(){});
}catch(e){}})();`;

export function ArrivalBeacon() {
  // dangerouslySetInnerHTML: 우리가 직접 적은 고정 글자만 넣으므로 안전합니다 (방문자가 넣은 값은 들어가지 않음)
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
