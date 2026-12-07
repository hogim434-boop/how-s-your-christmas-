"use client";

// 서버가 로그인과 함께 마을을 만들어 준 사람(?made=1)이 마을에 처음 들어왔을 때,
// X 광고에 「마을 만들기 완료」를 알립니다. (12.8)
//
// 💡 전에는 마을 만들기 화면(브라우저)이 마을을 만들고 바로 알렸습니다.
//    이제는 서버가 만들기 때문에, 알리는 일만 마을 화면에서 대신 합니다.
// 💡 같은 마을에서 새로고침해도 두 번 알리지 않게, 이 브라우저에 표시를 남깁니다.

import { useEffect } from "react";
import { trackXConversion } from "@/lib/analytics/xPixel";
import { readStorage, writeStorage } from "@/lib/storage";

export function VillageMadeConversion({ villageId }: { villageId: string }) {
  useEffect(() => {
    const key = `hyc-x-made-${villageId}`;
    if (readStorage(key)) return;
    writeStorage(key, "1");
    trackXConversion("villageCreated");
  }, [villageId]);
  return null;
}
