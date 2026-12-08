"use client";

// 내 캐릭터 머리 위에 떠서 따라다니는 말풍선입니다. (12.8, C안)
// 지금은 초대받은 사람이 첫 편지를 보낸 뒤 「他の友達とも村を作ってみる？」를 한 번 물을 때 씁니다.
//
// 우체통 말풍선(MailboxPrompt.tsx)과 같은 구조로 두 부분입니다.
//  - PlayerBubbleProjector: 3D 장면 안. 매 프레임 "캐릭터 머리 위 3D 좌표 → 화면 좌표"를 계산해 말풍선을 옮깁니다.
//  - PlayerBubbleLayer: 3D 바깥의 HTML 말풍선. (일본어 글꼴과 버튼 터치를 그대로 쓰기 위해)
//
// 💡 Projector는 말풍선이 필요할 때만 장면에 넣습니다. 평소에는 아무것도 계산하지 않습니다.

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { findPlayer } from "./FollowCamera";
import { EMOTE_EFFECT_HEIGHT } from "./EmoteEffects";

/** 말풍선 HTML id. Projector가 이 id로 찾아 위치를 옮깁니다 */
const BUBBLE_ELEMENT_ID = "player-bubble";
/** 말풍선 꼬리 끝의 높이 (캐릭터 발에서부터). 말풍선이 떠 있는 동안 😊 배지는 숨기므로 머리 바로 위 */
const BUBBLE_HEIGHT = EMOTE_EFFECT_HEIGHT - 0.2;
/** 화면 양 끝에서 띄울 여백(px) */
const EDGE = 12;

export function PlayerBubbleProjector() {
  const size = useThree((s) => s.size);
  // 계산용 임시 좌표 (매 프레임 새로 만들지 않도록 재사용)
  const point = useMemo(() => new THREE.Vector3(), []);
  // 캐릭터는 한 번 찾아 두고 재사용합니다
  const playerRef = useRef<THREE.Object3D | null>(null);

  useFrame(({ camera, scene }) => {
    const el = document.getElementById(BUBBLE_ELEMENT_ID);
    const player = findPlayer(scene, playerRef);
    if (!el || !player) return;
    camera.updateMatrixWorld();
    point.set(player.position.x, player.position.y + BUBBLE_HEIGHT, player.position.z).project(camera); // -1~1 화면 좌표
    const x = (point.x * 0.5 + 0.5) * size.width;
    const y = (-point.y * 0.5 + 0.5) * size.height;
    el.style.visibility = point.z > 1 ? "hidden" : "visible";

    // 말풍선 몸통은 화면 밖으로 잘리지 않게 좌우로 붙잡고, 꼬리는 늘 캐릭터 머리를 가리키게 합니다
    const half = el.offsetWidth / 2;
    const bodyX = Math.min(Math.max(x, half + EDGE), size.width - half - EDGE);
    el.style.transform = `translate(${bodyX}px, ${y}px) translate(-50%, -100%)`;
    const tail = el.querySelector<HTMLElement>("[data-tail]");
    if (tail) tail.style.transform = `translateX(${x - bodyX}px)`;
  });

  return null;
}

interface LayerProps {
  /** 말풍선 글자. 예: "他の友達とも村を作ってみる？" */
  text: string;
  /** 만들기 버튼 글자. 예: "村を作る" */
  ctaLabel: string;
  /** 나중에 버튼 글자. 예: "あとで" */
  laterLabel: string;
  onCreate: () => void;
  onLater: () => void;
}

export function PlayerBubbleLayer({ text, ctaLabel, laterLabel, onCreate, onLater }: LayerProps) {
  return (
    // 바깥은 터치를 3D로 흘려보내고(걷기 그대로), 말풍선만 누를 수 있게 합니다
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <div
        id={BUBBLE_ELEMENT_ID}
        role="dialog"
        aria-label={text}
        className="absolute left-0 top-0 w-[250px]"
        // 위치가 계산되기 전(첫 프레임)에는 숨겨 둡니다
        style={{ visibility: "hidden" }}
      >
        {/* 안쪽만 "톡" 튀어나오는 움직임 (우체통 말풍선과 같음). 동작 줄이기 설정이면 움직이지 않습니다 */}
        <div className="flex origin-bottom flex-col items-center motion-safe:animate-[prompt-pop_220ms_ease-out]">
          <div className="pointer-events-auto flex w-full flex-col items-center gap-2.5 rounded-[18px] border border-[#232b52]/10 bg-white px-3.5 py-3 text-[#232b52] shadow-[0_6px_20px_rgba(20,26,54,0.22)]">
            <p className="text-center text-sm font-bold leading-snug">{text}</p>
            <div className="flex w-full gap-1.5">
              <button
                type="button"
                onClick={onLater}
                className="min-h-11 flex-1 rounded-full bg-[#eef1f7] text-[13px] font-semibold active:scale-95"
              >
                {laterLabel}
              </button>
              <button
                type="button"
                onClick={onCreate}
                className="min-h-11 flex-[1.5] rounded-full bg-[#c8324a] text-[13px] font-bold text-white active:scale-95"
              >
                {ctaLabel}
              </button>
            </div>
          </div>
          {/* 말풍선 꼬리: 몸통이 화면 끝에 붙잡혀도 캐릭터 머리를 가리키도록 Projector가 좌우로 옮깁니다 */}
          <span
            data-tail
            aria-hidden="true"
            className="-mt-px size-0 border-x-8 border-t-8 border-x-transparent border-t-white"
          />
        </div>
      </div>
    </div>
  );
}
