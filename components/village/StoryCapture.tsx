"use client";

// 스토리 이미지에 넣을 "내 집 실제 3D 사진"을 찍는 부품입니다. (12.4 사용자 선택: 스토리 이미지 A안)
// ⚠️ 12.4 사용자 요청: 꾸민 모습은 스포라서, 찍는 동안만 내 집을 꾸밈 없는 0단계 모습으로 바꿔 찍습니다 (VillageScene의 drawnLevels)
// 마을 3D 화면(Canvas) 안에 두고, 바깥(공유 창)에서 captureRef.current() 를 부르면
// 한 장면 동안만 카메라를 내 집 앞으로 옮겨 그린 뒤, 그 화면을 그림판(canvas)에 복사하고 카메라를 되돌립니다.
//
// 💡 왜 "한 장면 안에서" 복사하나요?
//    3D 화면(WebGL)은 다 그린 뒤 화면에 내보내고 나면 그림을 지워 버립니다 (preserveDrawingBuffer 꺼짐 = 더 빠름).
//    그래서 "그린 직후, 같은 순간"에 복사해야 빈 그림이 아니라 진짜 장면이 찍힙니다.
// 💡 useFrame의 두 번째 값(우선순위) 순서:
//    0 = 평소 움직임(카메라 따라가기 등) → 0.5 = 여기서 카메라를 내 집 앞으로 → 1 = 밤의 빛 번짐 필터가 그리기
//    → 2 = 여기서 화면 복사 + 카메라 되돌리기.
//    아침에는 빛 번짐 필터가 없어서, 0.5 단계에서 직접 그립니다 (우선순위가 0보다 큰 부품이 있으면 자동 그리기가 멈추기 때문)
// 💡 이름표(HTML)는 3D 화면 바깥이라 사진에 찍히지 않습니다.

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import type { HouseSlot } from "@/lib/village/layout";

/** 사진 한 장을 찍어 돌려주는 함수 (9:16 세로 비율 canvas) */
export type StoryCaptureFn = () => Promise<HTMLCanvasElement>;

/** 카메라 자리 (집 앞 방향 기준). 휴대폰 세로 화면은 옆으로 좁게 보여서 멀리서, 우체통이 집을 가리지 않게 옆으로 돌려 찍습니다 */
const SHOT = {
  /** 집 가운데에서 앞쪽으로 몇 칸 나간 곳을 바라볼지 (처마 끝 근처) */
  aimForward: 0.8,
  /** 바라보는 높이 (1층 집) */
  aimHeight: 2.8,
  /** 카메라 거리·높이 */
  distance: 17,
  height: 6.5,
  /** 정면에서 옆으로 돌린 각도(라디안). 집 옆면과 마루가 함께 보이게 */
  yaw: 0.75,
} as const;

/** 찍기 전에 기다리는 장면 수 (내 집이 0단계 모습으로 다시 그려지는 시간) */
const WAIT_FRAMES = 6;

/** 스토리 이미지 크기(1080×1920)만큼 선명하게 찍으려고, 찍는 동안만 올리는 해상도 배율의 최대값 (휴대폰 메모리 보호) */
const MAX_CAPTURE_DPR = 3;

/** 스토리 비율 (가로 ÷ 세로) */
const STORY_ASPECT = 9 / 16;

type Job = { id: number; resolve: (c: HTMLCanvasElement) => void; reject: (e: Error) => void };

interface StoryCaptureProps {
  captureRef: MutableRefObject<StoryCaptureFn | null>;
  /** 내 집 자리 */
  slot: HouseSlot | undefined;
  /** 찍는 중인지 알려 줍니다 (찍는 동안 VillageScene이 내 집을 0단계 모습으로 바꿔 그림) */
  onActiveChange: (active: boolean) => void;
  /** 아침이면 true (빛 번짐 필터가 없어서 직접 그림) */
  manualRender: boolean;
}

export function StoryCapture({ captureRef, slot, onActiveChange, manualRender }: StoryCaptureProps) {
  const invalidate = useThree((s) => s.invalidate);
  const [job, setJob] = useState<Job | null>(null);
  // 찍을 때마다 1씩 늘어나는 번호 (찍기마다 새 부품으로 만들기 위해)
  const nextId = useRef(0);

  useEffect(() => {
    if (!slot) {
      captureRef.current = null;
      return;
    }
    captureRef.current = () =>
      new Promise<HTMLCanvasElement>((resolve, reject) => {
        nextId.current += 1;
        setJob({ id: nextId.current, resolve, reject });
        // 화면이 멈춰 있어도(창이 열린 동안 등) 한 장면을 그리게 합니다
        invalidate();
      });
    return () => {
      captureRef.current = null;
    };
  }, [captureRef, slot, invalidate]);

  // 찍기를 시작하면 내 집을 0단계로, 끝나면 원래대로
  useEffect(() => {
    onActiveChange(job !== null);
  }, [job, onActiveChange]);

  // 🖼️ 화질 (12.4 "스토리 배경 화질이 너무 별로" → 고침):
  //    평소 화면은 해상도 배율이 최대 2배라, 9:16으로 잘라 1080×1920으로 키우면 흐려집니다.
  //    찍는 몇 장면 동안만 배율을 "잘라 낸 부분이 1080×1920 이상"이 되도록 올렸다가 되돌립니다 (최대 3배).
  const setDpr = useThree((s) => s.setDpr);
  const size = useThree((s) => s.size);
  const normalDpr = useThree((s) => s.viewport.initialDpr);
  useEffect(() => {
    if (!job) return;
    // 잘라 낼 9:16 부분의 화면 크기(CSS 픽셀)
    const cropW = size.width / size.height > STORY_ASPECT ? size.height * STORY_ASPECT : size.width;
    const need = Math.min(MAX_CAPTURE_DPR, Math.max(normalDpr, 1080 / cropW));
    if (need > normalDpr) setDpr(need);
    return () => {
      if (need > normalDpr) setDpr(normalDpr);
    };
  }, [job, size.width, size.height, normalDpr, setDpr]);

  if (!job || !slot) return null;
  return (
    <CaptureJob
      // 같은 부품을 다시 쓰지 않도록 찍을 때마다 새로 만듭니다
      key={job.id}
      job={job}
      slot={slot}
      manualRender={manualRender}
      onDone={() => setJob(null)}
    />
  );
}

function CaptureJob({ job, slot, manualRender, onDone }: { job: Job; slot: HouseSlot; manualRender: boolean; onDone: () => void }) {
  // 원래 카메라 자리 (찍은 뒤 되돌리기용). useRef: 바꿔도 화면을 다시 그리지 않는 보관함
  const saved = useRef({ position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), done: false, posed: false, frames: 0 }).current;
  const invalidate = useThree((s) => s.invalidate);
  // 이 부품이 화면에 붙은 뒤 한 장면을 더 그리게 합니다 (멈춰 둔 화면에서도 아래 두 단계가 돌도록)
  useEffect(() => {
    invalidate();
  }, [invalidate]);

  // ① 카메라를 내 집 앞으로 (평소 카메라 움직임이 끝난 뒤, 그리기 전)
  useFrame(({ camera, gl, scene, invalidate: redraw }) => {
    if (saved.done) return;
    // 내 집이 0단계 모습으로 바뀌어 그려질 때까지 몇 장면 기다립니다 (그동안은 평소 화면 그대로)
    saved.frames += 1;
    if (saved.frames < WAIT_FRAMES) {
      if (manualRender) gl.render(scene, camera);
      redraw();
      return;
    }
    saved.posed = true;
    saved.position.copy(camera.position);
    saved.quaternion.copy(camera.quaternion);
    // 집 앞면은 +z 방향을 y축으로 rotation만큼 돌린 쪽 (lib/village/layout.ts)
    const fx = Math.sin(slot.rotation);
    const fz = Math.cos(slot.rotation);
    const c = Math.cos(SHOT.yaw);
    const s = Math.sin(SHOT.yaw);
    const dx = fx * c - fz * s;
    const dz = fx * s + fz * c;
    const aim = new THREE.Vector3(slot.x + fx * SHOT.aimForward, SHOT.aimHeight, slot.z + fz * SHOT.aimForward);
    camera.position.set(aim.x + dx * SHOT.distance, aim.y + SHOT.height, aim.z + dz * SHOT.distance);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    if (manualRender) gl.render(scene, camera);
  }, 0.5);

  // ② 방금 그린 화면을 9:16으로 잘라 복사하고 카메라를 되돌립니다
  useFrame(({ camera, gl }) => {
    if (saved.done || !saved.posed) return;
    saved.done = true;
    try {
      const src = gl.domElement;
      // 화면 가운데에서 9:16 부분만 (휴대폰 세로 화면은 위아래를 조금, 컴퓨터 가로 화면은 양옆을 많이 자름)
      let w = src.width;
      let h = src.height;
      if (w / h > STORY_ASPECT) w = Math.round(h * STORY_ASPECT);
      else h = Math.round(w / STORY_ASPECT);
      const out = document.createElement("canvas");
      out.width = w;
      out.height = h;
      const ctx = out.getContext("2d");
      if (!ctx) throw new Error("그림판(canvas)을 쓸 수 없습니다");
      ctx.drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, 0, 0, w, h);
      job.resolve(out);
    } catch (e) {
      job.reject(e instanceof Error ? e : new Error("내 집 사진을 찍지 못했습니다"));
    } finally {
      camera.position.copy(saved.position);
      camera.quaternion.copy(saved.quaternion);
      camera.updateMatrixWorld();
      // 다음 장면부터는 평소대로 (이 부품이 사라지면 자동 그리기도 다시 켜집니다)
      queueMicrotask(onDone);
    }
  }, 2);

  return null;
}
