"use client";

// 밤 모드의 "후처리": 다 그린 화면 위에 사진 필터처럼 한 번 더 입히는 효과입니다.
// 예전 시안(_archive/prototypes/island-3d/src/Effects.tsx)의 "미니어처 밤" 설정과 똑같습니다.
//
// - (구석 그림자 N8AO는 12.1에 뺐습니다: 밤 한 장의 약 1/3을 차지하는 가장 무거운 단계였고,
//    사용자가 휴대폰에서 직접 끄고 켜 비교한 뒤 빼기로 결정. 노트북·휴대폰 모두 적용.
//    다시 넣으려면 git 기록의 12.1 이전 SkyEffects.tsx를 참고하세요)
// - Bloom(빛 번짐): 아주 밝은 곳(전구·가로등) 둘레로 빛이 퍼져 보이게 합니다
//   (12.1 성능: 빛을 퍼뜨리는 흐림 단계 8 → 5. 비교 이미지에서 차이를 구별하지 못해 적용)
// - Vignette: 화면 가장자리를 어둑하게
// - ToneMapping(NEUTRAL): 밝기를 자연스럽게 정리
// - (계단 다듬기 SMAA도 12.1에 뺐습니다: 사용자가 휴대폰에서 직접 끄고 켜 비교한 뒤 빼기로 결정.
//    물체 가장자리가 조금 계단처럼 보일 수 있습니다. 노트북 측정상 밤 한 장의 약 16%)
//
// ⚠️ 화면 전체를 한 번 더 처리하므로 휴대폰에 부담이 생깁니다. 그래서 아침에는 쓰지 않습니다.

import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";

export function SkyEffects() {
  return (
    // stencilBuffer: 반투명한 집 뒤 우체통·캐릭터를 또렷하게 보여 주는 "도장 판"을 후처리에서도 유지
    <EffectComposer multisampling={0} stencilBuffer>
      <Bloom mipmapBlur levels={5} luminanceThreshold={0.85} luminanceSmoothing={0.35} intensity={1.1} radius={0.7} />
      <Vignette offset={0.25} darkness={0.55} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
    </EffectComposer>
  );
}
