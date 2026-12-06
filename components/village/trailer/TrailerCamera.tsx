"use client";

// 홍보 영상 촬영 모드의 카메라입니다. 평소의 FollowCamera 대신 이것을 씁니다.
// 클립표(lib/trailer/clips.ts)에 적힌 대로, 시간에 따라 정해진 길을 움직입니다.

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import type { Clip } from "@/lib/trailer/clips";
import { mixPose, type CamPose } from "@/lib/trailer/camera";
import { shootState, shootTime } from "@/lib/trailer/shootState";
import { findPlayer } from "../FollowCamera";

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
  });

  return null;
}
