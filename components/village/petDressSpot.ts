// 꾸미기 보기에서 펫이 서는 자리 (12.11)
// 마을 꾸미기(Pets.tsx)와 /start 옷 입히기 장면(StartDressScene.tsx)이 같은 자리·같은 방향에 펫을 세우려고 함께 씁니다.
//
// 💡 꾸미기 카메라는 늘 같은 방향(DRESS_CAM)에서 캐릭터를 비추므로,
//    "캐릭터 발에서 화면 왼쪽으로 조금, 살짝 뒤로"인 자리는 늘 화면에서 캐릭터 왼쪽 옆이 됩니다.

import { DRESS_CAM } from "./FollowCamera";

/**
 * 캐릭터 발에서 화면 오른쪽으로 이만큼 (음수 = 왼쪽).
 * 12.11 화면 확인: 오른쪽(1.15)은 휴대폰 화면 끝에 반쯤 잘렸고, 0.85로 좁히니 마을 시작 자리 오른쪽의 선물 상자와 겹쳐서
 * (사용자 피드백) 빈 바닥인 왼쪽에 세웁니다. /start 배경 사진도 같은 자리라 같이 맞습니다
 */
const SIDE = -0.85;
/** 캐릭터 발에서 카메라 반대쪽(뒤)으로 이만큼: 카메라에서 조금 멀어져야 펫이 너무 크게 보이지 않고 화면 안에 들어옵니다 */
const FRONT = -0.3;

// 카메라가 캐릭터를 보는 방향(땅 위, 길이 1)에서 카메라 쪽·화면 오른쪽 방향을 한 번만 구해 둡니다
const VIEW_LEN = Math.hypot(DRESS_CAM.offset[0], DRESS_CAM.offset[2]);
/** 카메라 쪽 방향 */
const TOWARD = { x: DRESS_CAM.offset[0] / VIEW_LEN, z: DRESS_CAM.offset[2] / VIEW_LEN };
/** 화면 오른쪽 방향 (카메라 쪽 방향을 90도 돌린 것) */
const RIGHT = { x: TOWARD.z, z: -TOWARD.x };

/** 캐릭터 발 자리(ox, oz) → 꾸미기 보기에서 펫이 설 자리 */
export function dressPetSpot(ox: number, oz: number): { x: number; z: number } {
  return { x: ox + RIGHT.x * SIDE + TOWARD.x * FRONT, z: oz + RIGHT.z * SIDE + TOWARD.z * FRONT };
}
