"use client";

// 홍보 영상 촬영 모드의 카메라입니다. 평소의 FollowCamera 대신 이것을 씁니다.
// 클립표(lib/trailer/clips.ts)에 적힌 대로, 시간에 따라 정해진 길을 움직입니다.

import { useMemo, useRef } from "react";
import { Vector3, type Object3D } from "three";
import { useFrame } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import type { Clip } from "@/lib/trailer/clips";
import { mixPose, type CamPose } from "@/lib/trailer/camera";
import { shootState, shootTime } from "@/lib/trailer/shootState";
import { findPlayer } from "../FollowCamera";
import { EMOTE_EFFECT_HEIGHT } from "../EmoteEffects";

/** 말풍선 꼬리 끝 높이 (발에서부터). 게임 안 말풍선(PlayerBubble)과 같은 자리 */
const HEAD_TIP = EMOTE_EFFECT_HEIGHT - 0.2;

declare global {
  interface Window {
    /** 촬영 프로그램(scripts/trailer/shoot.cjs --cam)이 넣는 고정 카메라 자리 */
    __shootCam?: CamPose;
  }
}

export function TrailerCamera({ clip }: { clip: Clip }) {
  const playerRef = useRef<import("three").Object3D | null>(null);
  // 지금 카메라 자세 (느슨하게 따라갈 때 이전 값이 필요합니다)
  const current = useRef<CamPose | null>(null);
  // 카메라의 원래 near 값 (클립이 near를 안 정하면 이 값을 씁니다)
  const baseNear = useRef<number | null>(null);

  const tip = useMemo(() => new Vector3(), []);
  const body = useMemo(() => new Vector3(), []);

  useFrame(({ camera, scene }, delta) => {
    const p = findPlayer(scene, playerRef);
    // 촬영 프로그램이 --cam 으로 카메라 자리를 넣었으면 클립표 대신 그 자리를 씁니다 (구도를 빌드 없이 시험할 때)
    const override = typeof window !== "undefined" ? window.__shootCam : undefined;
    const goal = override ?? clip.camera({
      t: shootTime(),
      player: p ? { x: p.position.x, y: p.position.y, z: p.position.z, rot: p.rotation.y } : null,
      letter: shootState.letter,
    });
    // 촬영이 시작되기 전에는 바로 그 자리에, 시작한 뒤에는 smooth 값만큼 느슨하게 따라갑니다
    const started = shootState.start !== null;
    const pose =
      started && clip.smooth && current.current ? mixPose(current.current, goal, 1 - Math.exp(-delta / clip.smooth)) : goal;
    current.current = pose;

    camera.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    camera.lookAt(pose.look[0], pose.look[1], pose.look[2]);
    const cam = camera as PerspectiveCamera;
    baseNear.current ??= cam.near;
    const near = goal.near ?? baseNear.current;
    if (cam.fov !== pose.fov || cam.near !== near) {
      cam.fov = pose.fov;
      cam.near = near;
      cam.updateProjectionMatrix();
    }

    // 말풍선용 머리 위치 기록: 화면 비율(0~1) x,y. 내 캐릭터 먼저, 그다음 가짜 주민들 (이름 순)
    if (clip.trackHeads && started) {
      camera.updateMatrixWorld();
      const heads: Object3D[] = [];
      if (p) heads.push(p);
      scene.children.forEach(function walk(o) {
        if (o.name.startsWith("remote:")) heads.push(o);
        o.children.forEach(walk);
      });
      const cells = heads.map((h) => {
        // 감정표현으로 콩 뛰면 캐릭터 몸(첫 자식)만 위로 올라감 → 그만큼 더해 말풍선도 같이 뜀 (12.8)
        const lift = h.children[0] ? h.children[0].getWorldPosition(body).y - h.position.y : 0;
        tip.set(h.position.x, h.position.y + HEAD_TIP + lift, h.position.z).project(camera);
        return `${(tip.x * 0.5 + 0.5).toFixed(4)},${(-tip.y * 0.5 + 0.5).toFixed(4)}`;
      });
      console.log(`[shoot] head ${shootTime().toFixed(4)} ${cells.join(" ")}`);
    }
  });

  return null;
}
