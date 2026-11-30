"use client";

// 장식 그림 한 장을 그려 주는 부품입니다. (장식 바꾸기 창의 미리 보기·고르기 버튼이 함께 씁니다. 11.30)
//
// 💡 어떻게 그리나요?
//   마을과 "같은 3D 모양·같은 재질"을, 화면에 보이지 않는 작은 3D 도화지에 한 번 그린 뒤 그 결과를 평범한 그림(<canvas>)으로 옮깁니다.
//   그래서 고른 것과 트리에 달리는 것이 똑같이 보입니다.
// ⚡ 왜 가볍나요?
//   - 3D 도화지는 그림이 몇 장이든 딱 하나만 만듭니다.
//   - 장식 바꾸기 창을 닫으면 3D 도화지를 완전히 끕니다(releasePainter). 휴대폰은 3D 도화지가 둘 이상 켜져 있으면
//     마을 화면까지 느려지기 쉬워서, 창이 닫혀 있는 동안에는 마을 화면 하나만 남깁니다. (11.30)
//   - 한 번 그린 그림은 보관해 두고(그림 보관함), 같은 모양·색·크기가 다시 필요하면 3D로 다시 그리지 않고 꺼내 씁니다.
//   - 모양이나 색이 바뀔 때만 다시 그립니다. 가만히 있을 때는 아무것도 계산하지 않습니다.
//   - 옮겨진 것은 평범한 그림이라서, 흔들기·튀어 오르기 같은 움직임을 CSS(화면 꾸미기 언어)로 값싸게 줄 수 있습니다.

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import * as THREE from "three";
import type { OrnamentKind } from "@/lib/decor/ornamentKinds";
import { stagedGeometry, upgradedMaterial, type OrnamentStage } from "../upgradedOrnaments";

/** 보이지 않는 3D 도화지의 한 변 길이(픽셀). 이보다 큰 그림은 이 크기로 그립니다 */
const BUFFER = 640;

type Painter = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  mesh: THREE.InstancedMesh;
};

let painter: Painter | null = null;
let painterFailed = false;

/**
 * 3D 도화지를 끕니다. 장식 바꾸기 창이 닫힐 때 부릅니다. 다음에 그림이 필요하면 getPainter 가 새로 만듭니다.
 * 💡 장식 모양(geometry)과 재질은 마을 화면과 함께 쓰는 것이라 지우지 않고, 이 도화지에 올려 둔 것만 정리합니다.
 */
export function releasePainter(): void {
  if (!painter) return;
  painter.renderer.dispose();
  // 브라우저에 "이 3D 도화지는 이제 안 쓴다"고 알려서 그래픽 메모리를 바로 돌려받습니다
  painter.renderer.forceContextLoss();
  painter = null;
}

/** 그림 보관함: 같은 그림을 다시 그리지 않도록 보관합니다. 너무 많아지면 가장 오래된 것부터 버립니다 */
const PICTURE_CACHE_LIMIT = 64;
const pictureCache = new Map<string, HTMLCanvasElement>();

/** 3D 도화지를 처음 쓸 때 한 번만 만듭니다. 만들 수 없는 기기(3D 미지원)에서는 null */
function getPainter(): Painter | null {
  if (painter || painterFailed) return painter;
  try {
    const canvas = document.createElement("canvas");
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(1);
    renderer.setSize(BUFFER, BUFFER, false);
    // 마을 화면과 같은 색 보정 (React Three Fiber의 기본값)
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setClearColor(0x000000, 0);
    renderer.setScissorTest(true);

    const scene = new THREE.Scene();
    // 낮 조명 (VillageScene.tsx 와 같은 값). 💡 장면 전체를 고르게 비추는 빛이라 가볍습니다
    scene.add(new THREE.HemisphereLight("#ffffff", "#dbe6f2", 2.0));
    const sun = new THREE.DirectionalLight("#ffffff", 1.1);
    sun.position.set(8, 16, 10);
    scene.add(sun);

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);
    camera.position.set(0, 0, 500);

    // 고른 색은 "장식별 색 칸(instanceColor)"에 넣어야 해서, 한 개짜리 InstancedMesh 로 그립니다 (마을과 같은 방식)
    const mesh = new THREE.InstancedMesh(new THREE.BufferGeometry(), upgradedMaterial(), 1);
    mesh.frustumCulled = false;
    mesh.setMatrixAt(0, new THREE.Matrix4());
    scene.add(mesh);

    painter = { renderer, scene, camera, mesh };
  } catch {
    painterFailed = true;
  }
  return painter;
}

export type OrnamentLook = {
  kind: OrnamentKind;
  /** 고른 색 (#rrggbb) */
  color: string;
  /** 그릴 단계 (1~4) */
  stage: number;
  /** 2·3·4단계에서 고른 무늬 번호 */
  picks: readonly [number, number, number];
};

const tint = new THREE.Color();

/**
 * 장식을 그려서 target 그림에 옮깁니다. 장식 크기에 맞춰 자동으로 꽉 차게 그립니다.
 *  - align "center": 그림 한가운데에 (고르기 버튼용)
 *  - align "top": 끈을 묶는 꼭대기를 그림 맨 위에 붙여서 (끈에 매달린 미리 보기용)
 * 가로는 "center"면 장식 모양의 한가운데, "top"이면 "끈을 묶는 곳"이 가운데에 옵니다.
 * (양말처럼 한쪽으로 치우친 모양도 고르기 버튼에서는 칸 한가운데에 놓여서, 간격이 고르게 보입니다)
 */
export function paintOrnament(target: HTMLCanvasElement, look: OrnamentLook, align: "center" | "top" = "center", pad = 0.06): void {
  const context = target.getContext("2d");
  if (!context) return;
  // 보관함에 같은 그림이 있으면 그대로 옮겨 그립니다 (3D 계산 없음)
  const key = `${look.kind}|${look.color}|${look.stage}|${look.picks.join(",")}|${target.width}x${target.height}|${align}|${pad}`;
  const saved = pictureCache.get(key);
  if (saved) {
    context.clearRect(0, 0, target.width, target.height);
    context.drawImage(saved, 0, 0);
    return;
  }
  const tools = getPainter();
  if (!tools) return;
  const { renderer, scene, camera, mesh } = tools;
  const width = Math.min(BUFFER, target.width);
  const height = Math.min(BUFFER, target.height);
  if (width < 1 || height < 1) return;

  const stage = Math.min(4, Math.max(1, look.stage)) as OrnamentStage;
  const geometry = stagedGeometry(look.kind, stage, look.picks);
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  // 가로 가운데: 고르기 버튼(center)은 모양의 한가운데, 매달린 미리 보기(top)는 끈을 묶는 곳(0)
  const middleX = align === "center" ? (box.min.x + box.max.x) / 2 : 0;
  const halfWidth = Math.max(Math.abs(box.min.x - middleX), Math.abs(box.max.x - middleX));
  const tall = box.max.y - box.min.y;
  // 3D 길이 1이 몇 픽셀인지: 여백(pad)을 빼고, 가로·세로 가운데 더 빠듯한 쪽에 맞춥니다
  const unit = Math.min((width * (1 - pad * 2)) / (halfWidth * 2), (height * (1 - pad * 2)) / tall);
  const viewWidth = width / unit;
  const viewHeight = height / unit;
  const top = align === "top" ? box.max.y + 1 / unit : (box.max.y + box.min.y) / 2 + viewHeight / 2;
  camera.left = middleX - viewWidth / 2;
  camera.right = middleX + viewWidth / 2;
  camera.top = top;
  camera.bottom = top - viewHeight;
  camera.updateProjectionMatrix();

  mesh.geometry = geometry;
  mesh.setColorAt(0, tint.set(look.color));
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  // 도화지의 왼쪽 아래 구석(width × height)에만 그립니다
  renderer.setViewport(0, 0, width, height);
  renderer.setScissor(0, 0, width, height);
  renderer.clear();
  renderer.render(scene, camera);

  context.clearRect(0, 0, target.width, target.height);
  // 3D는 아래에서 위로, 그림은 위에서 아래로 세기 때문에 세로 위치를 뒤집어 가져옵니다
  context.drawImage(renderer.domElement, 0, BUFFER - height, width, height, 0, 0, target.width, target.height);

  // 다 그린 그림을 보관함에 복사해 둡니다
  const copy = document.createElement("canvas");
  copy.width = target.width;
  copy.height = target.height;
  copy.getContext("2d")?.drawImage(target, 0, 0);
  pictureCache.set(key, copy);
  if (pictureCache.size > PICTURE_CACHE_LIMIT) pictureCache.delete(pictureCache.keys().next().value!);
}

interface OrnamentPictureProps extends OrnamentLook {
  /** 그림 크기 (화면 픽셀) */
  width: number;
  height: number;
  align?: "center" | "top";
  /** 가장자리 여백 비율 (0~0.5) */
  pad?: number;
  className?: string;
  style?: CSSProperties;
}

/** 장식 그림 한 장. 모양·색·크기가 바뀔 때만 다시 그립니다 */
export function OrnamentPicture({ kind, color, stage, picks, width, height, align = "center", pad = 0.06, className, style }: OrnamentPictureProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [pick2, pick3, pick4] = picks;
  // 💡 useLayoutEffect: 화면에 보이기 "직전"에 그립니다. 그래서 빈 그림이 깜빡이지 않습니다
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    // 선명하게 보이도록 기기의 화소 배율만큼 크게 그립니다 (최대 3배)
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    paintOrnament(canvas, { kind, color, stage, picks: [pick2, pick3, pick4] }, align, pad);
  }, [kind, color, stage, pick2, pick3, pick4, width, height, align, pad]);
  return <canvas ref={ref} aria-hidden="true" className={className} style={{ width, height, ...style }} />;
}
