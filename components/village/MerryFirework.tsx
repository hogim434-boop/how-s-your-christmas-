"use client";

// 12.25 ~ 12.26에 트리 위 하늘에 뜨는 "Merry Christmas" 글자 폭죽입니다. (F018, 로드맵 Task 021)
// 11.29 사용자 요청: 직접 만든 폭죽이 어색함 → 일반 폭죽(VfxFireworks.tsx)과 같은 입자 효과 엔진으로 다시 만듦.
//   엔진: wawa-vfx-vanilla (MIT) / 불꽃 그림: Kenney Particle Pack (CC0)
//
// 한 번 터지는 순서 (약 7초마다 반복)
//   ① 쏘아 올림: 글자마다 불씨가 하나씩, 왼쪽 글자부터 차례로 올라가며 불티를 남깁니다
//   ② 터짐: 꼭대기에서 번쩍하고, 불꽃이 빠르게 튀어나가 그 글자 모양으로 자리를 잡습니다.
//      지나간 자리에는 불티가 남고, 사방으로도 불꽃이 둥글게 튑니다
//   ③ 식음: 글자 모양인 채로 천천히 처지면서, 알갱이마다 다른 때에 깜빡이다 주황빛으로 꺼집니다
//
// 글자 모양을 얻는 방법
//   보이지 않는 도화지(canvas)에 글자를 쓴 뒤, 일정한 간격으로 "여기에 글자가 칠해졌나?"를 물어
//   칠해진 자리마다 불꽃이 도착할 자리를 하나씩 정합니다.
//
// 💡 걷는 화면의 카메라는 아래를 내려다봐서 트리 위 하늘이 보이지 않습니다. 이 글자는 "트리 전체 보기"에서 보입니다.

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { AppearanceMode, RenderMode, VFXParticlesCore, vfxStore, type EmitCallbackSettings } from "wawa-vfx-vanilla";
import { TREE_HEIGHT } from "@/lib/village/layout";
import { useNight } from "./nightContext";

/** 글자 두 줄: 가운데 높이(트리 꼭대기 기준), 글자 높이(3D 길이) */
const LINES = [
  { text: "Merry", y: 7.4, height: 2.5 },
  { text: "Christmas", y: 4.5, height: 2.5 },
];
/** 한 줄이 넘지 않을 가로 길이: 세로로 긴 휴대폰 화면의 "트리 전체 보기"에 들어오는 폭 */
const MAX_WIDTH = 15;
/**
 * 박자(초)
 *  - stagger: 같은 줄에서 다음 글자가 터질 때까지 / lineGap: 둘째 줄이 늦게 시작하는 시간
 *  - launch: 쏘아 올리는 시간 / life: 불꽃 알갱이의 수명(가장 짧은 것 ~ 가장 긴 것) / rest: 다음 판까지 쉬는 시간
 *  - trail: 터진 뒤 불티를 남기는 시간 / trailLife: 불티 하나가 떠 있는 시간
 */
const TIMING = { stagger: 0.13, lineGap: 0.45, launch: 0.75, life: [2.6, 3.8] as const, rest: 0.7, trail: 0.4, trailLife: 0.5 };
/** 아래로 처지는 세기 (일반 폭죽보다 약하게: 글자가 오래 읽히도록) */
const GRAVITY = -0.45;
/** 색 조합 [글자 색, 잔불꽃 색]: 글자마다 다음 색으로 넘어가고, 터질 때마다 한 칸씩 밀립니다 */
const PALETTES: [string, string][] = [
  ["#ff5a5f", "#ffd166"], // 빨강 + 금
  ["#ffd166", "#fff4d0"], // 금 + 흰
  ["#5ee08a", "#f4fff0"], // 초록 + 흰
  ["#6cb4ff", "#ff8fc7"], // 파랑 + 분홍
  ["#ff8fc7", "#ffd166"], // 분홍 + 금
];
/**
 * 기기별 설정: 글자 점 간격(도화지 픽셀), 글자마다 사방으로 튀는 불꽃 수, 불티를 남기는 간격(초), 입자 최대 개수
 * 💡 입자 자리는 돌려 쓰기 때문에, 한 판에 나오는 입자보다 넉넉해야 아직 떠 있는 불꽃이 덮어써지지 않습니다
 */
const DETAIL = {
  full: { step: 5, halo: 30, trailEvery: 0.05, particles: 16000 },
  lite: { step: 6, halo: 18, trailEvery: 0.08, particles: 8000 },
};

/** 도화지에서 뽑은 점: 자리(x, y)와 몇 번째 글자인지 */
type Sample = { x: number; y: number; letter: number };

/**
 * 글자 한 줄을 도화지에 쓰고, 칠해진 자리를 점 목록으로 돌려줍니다. step = 점 사이 간격(도화지 픽셀)
 * 좌표는 줄 가운데가 (0, 0), 글자 높이가 1이 되게 맞춥니다. centers는 글자마다의 가운데 x입니다.
 * 점을 바둑판처럼 고르게 놓으면 전광판처럼 보여서, 칸 안에서 자리를 무작위로 흩습니다.
 */
function sampleText(text: string, step: number, random: () => number): { points: Sample[]; centers: number[]; aspect: number } {
  const fontSize = 96;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { points: [], centers: [], aspect: 1 };
  const font = `800 ${fontSize}px ui-rounded, "Arial Rounded MT Bold", "Hiragino Maru Gothic ProN", system-ui, sans-serif`;
  ctx.font = font;
  const pad = 4;
  // 글자마다 어디서 끝나는지 (앞에서부터 잰 폭)
  const ends = Array.from(text, (_, i) => pad + ctx.measureText(text.slice(0, i + 1)).width);
  const width = Math.ceil(ends[ends.length - 1]) + pad;
  const height = Math.ceil(fontSize * 1.3);
  canvas.width = width;
  canvas.height = height;
  // 도화지 크기를 바꾸면 설정이 지워져서 글꼴을 다시 정합니다
  ctx.font = font;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  ctx.fillText(text, pad, height / 2);
  const data = ctx.getImageData(0, 0, width, height).data;
  const points: Sample[] = [];
  for (let cy = 0; cy < height; cy += step) {
    for (let cx = 0; cx < width; cx += step) {
      // 칸 안의 무작위 한 점을 골라, 그 자리가 칠해져 있을 때만 불꽃을 놓습니다
      const x = Math.min(width - 1, Math.floor(cx + random() * step));
      const y = Math.min(height - 1, Math.floor(cy + random() * step));
      if (data[(y * width + x) * 4 + 3] <= 128) continue;
      const found = ends.findIndex((end) => x < end);
      const letter = found === -1 ? text.length - 1 : found;
      points.push({ x: (x - width / 2) / height, y: (height / 2 - y) / height, letter });
    }
  }
  const centers = ends.map((end, i) => ((i === 0 ? pad : ends[i - 1]) + end) / 2).map((x) => (x - width / 2) / height);
  return { points, centers, aspect: width / height };
}

/** 글자 하나: 터지는 자리, 불씨가 출발하는 시각(한 판 안에서), 불꽃마다 [방향 x, y, z, 빠르기, 수명] */
type Letter = { center: THREE.Vector3; delay: number; sparks: Float32Array; index: number };

/** 모든 글자의 불꽃 자리를 미리 계산합니다 (한 번만) */
function buildLetters(detail: (typeof DETAIL)["full"]): Letter[] {
  let seed = 1225;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const letters: Letter[] = [];
  LINES.forEach((line, lineIndex) => {
    const { points, centers, aspect } = sampleText(line.text, detail.step, random);
    // 줄이 너무 길면 화면 폭에 맞게 줄입니다
    const size = Math.min(line.height * 1.3, MAX_WIDTH / aspect);
    const lineY = TREE_HEIGHT + line.y;
    centers.forEach((cx, letter) => {
      const center = new THREE.Vector3(cx * size, lineY, 0);
      const mine = points.filter((p) => p.letter === letter);
      const sparks = new Float32Array((mine.length + detail.halo) * 5);
      // 글자 모양으로 가는 불꽃: "도착할 자리까지의 거리 ÷ 수명"을 빠르기로 주면 엔진이 딱 그 자리에 데려다 놓습니다
      mine.forEach((p, i) => {
        const dx = p.x * size - center.x;
        const dy = lineY + p.y * size - center.y;
        const distance = Math.hypot(dx, dy) || 1e-4;
        const life = TIMING.life[0] + random() * (TIMING.life[1] - TIMING.life[0]);
        sparks.set([dx / distance, dy / distance, 0, distance / life, life], i * 5);
      });
      // 사방으로 튀는 불꽃: 공 표면에 고르게(황금각) 퍼뜨리고, 빠르기를 조금씩 다르게 합니다
      for (let k = 0; k < detail.halo; k++) {
        const y = 1 - (k / (detail.halo - 1)) * 2;
        const r = Math.sqrt(1 - y * y);
        const phi = k * 2.399963 + letter;
        const life = 1.3 + random() * 0.7;
        sparks.set([Math.cos(phi) * r, y, Math.sin(phi) * r, (2.2 + random() * 1.4) / life, life], (mine.length + k) * 5);
      }
      letters.push({ center, delay: lineIndex * TIMING.lineGap + letter * TIMING.stagger, sparks, index: letters.length });
    });
  });
  return letters;
}

/**
 * 엔진에 등록하는 이름을 만들 때마다 다르게 붙입니다.
 * 💡 밤/아침이 바뀌면 입자 묶음을 새로 만들고 옛것을 치우는데, 이름이 같으면 옛것을 치울 때 새것의 등록까지 지워집니다
 */
let serial = 0;
const nextName = () => `merry-fireworks-${serial++}`;
const ZERO: [number, number, number] = [0, 0, 0];
/** 엔진의 "처음엔 아주 빠르고 곧 느려지는" 움직임과 같은 식 (불티를 남길 자리를 우리도 계산해야 해서) */
const easeOut = (p: number) => 1 - (1 - Math.min(1, p)) ** 4;

/** 입자 하나의 기본값 (필요한 것만 바꿔 씁니다) */
function particle(over: Partial<EmitCallbackSettings>): EmitCallbackSettings {
  return {
    position: ZERO,
    direction: ZERO,
    scale: [1, 1, 1],
    rotation: ZERO,
    rotationSpeed: ZERO,
    lifetime: [0, 1],
    colorStart: "#ffffff",
    colorEnd: "#ffffff",
    speed: [0],
    ...over,
  };
}

/** 글자 하나의 진행 상태: stage 0 = 기다림, 1 = 올라가는 중, 2 = 터져서 불티를 남기는 중, 3 = 끝 */
type LetterState = { stage: 0 | 1 | 2 | 3; burstAt: number; nextTrail: number };

export function MerryFireworks() {
  const night = useNight();

  // 엔진의 입자 묶음. 밤/아침이 바뀌면 새로 만듭니다 (빛을 섞는 방식이 달라서)
  const { core, name, detail, letters, period } = useMemo(() => {
    // 손가락으로 쓰는 기기(휴대폰·태블릿)면 점을 성기게 놓습니다
    const detail = window.matchMedia("(pointer: coarse)").matches ? DETAIL.lite : DETAIL.full;
    const letters = buildLetters(detail);
    const lastStart = Math.max(...letters.map((l) => l.delay));
    const period = lastStart + TIMING.launch + TIMING.life[1] + TIMING.rest;
    const glow = new THREE.TextureLoader().load("/textures/particles/glow.png");
    const name = nextName();
    const core = new VFXParticlesCore(
      name,
      {
        nbParticles: detail.particles,
        intensity: night ? 2.4 : 1,
        renderMode: RenderMode.Billboard, // 늘 카메라를 보는 납작한 그림
        appearance: AppearanceMode.Square,
        gravity: [0, GRAVITY, 0],
        easeFunction: "easeOutQuart", // 처음엔 아주 빠르게 튀어나가고 곧 느려집니다
        fadeSize: [0.02, 1.0],
        fadeAlpha: [0, 1.0],
        frustumCulled: false, // 입자 위치를 그래픽 카드가 정하므로 "화면 밖이라 생략"하는 판단을 끕니다
        // 밤: 빛을 더해서 겹칠수록 밝게 / 아침: 밝은 하늘에 묻히지 않게 색을 그대로 얹기
        blendingMode: night ? THREE.AdditiveBlending : THREE.NormalBlending,
        shadingHooks: {
          // vLife: 수명이 얼마나 지났는지(0 ~ 1) / vSeed: 입자마다 다른 번호
          customVaryings: "varying float vSeed; varying float vLife;",
          vertexBeforeOutput: "vSeed = float(gl_InstanceID); vLife = progress;",
          fragmentBeforeOutput: /* glsl */ `
            // 수명의 뒤쪽에서 입자마다 제각각 깜빡이며 주황빛 불티로 식어 꺼집니다
            float late = smoothstep(0.5, 0.95, vLife);
            float blink = step(0.45, fract(sin(vSeed * 12.9898 + floor(uTime * 16.0) * 78.233) * 43758.5453));
            finalColor = mix(finalColor, vec3(1.0, 0.55, 0.22) * uIntensity, late * 0.55);
            finalColor *= mix(1.0, 0.3 + 0.95 * blink, late);
            alpha *= 1.0 - smoothstep(0.62, 1.0, vLife);
            ${night ? "finalColor += tex.a * tex.a * 0.5 * (1.0 - vLife);" : "alpha = min(1.0, alpha * 2.6);"}
          `,
        },
      },
      undefined,
      glow,
    );
    return { core, name, detail, letters, period };
  }, [night]);
  useEffect(() => () => core.dispose(), [core]);

  const show = useRef<{ start: number; round: number; states: LetterState[] } | null>(null);
  const lastTime = useRef(0);

  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    const emit = vfxStore.getState().emit;
    // 새 판 시작 (처음이거나, 한 판이 끝났거나, 화면을 오래 떠났다 돌아왔을 때)
    if (!show.current || now - show.current.start >= period || now - lastTime.current > 1.5) {
      show.current = {
        start: now,
        round: (show.current?.round ?? -1) + 1,
        states: letters.map(() => ({ stage: 0, burstAt: 0, nextTrail: 0 })),
      };
    }
    lastTime.current = now;
    const { start, round, states } = show.current;

    for (const letter of letters) {
      const state = states[letter.index];
      if (state.stage === 3) continue;
      const since = now - start - letter.delay;
      if (since < 0) continue;
      const { center, sparks } = letter;
      const count = sparks.length / 5;
      const [main, extra] = PALETTES[(letter.index + round) % PALETTES.length];

      // ① 올라가는 불씨: 지금 자리에 불티를 떨굽니다
      if (since < TIMING.launch) {
        state.stage = 1;
        const rise = 1 - (1 - since / TIMING.launch) ** 3;
        const y = THREE.MathUtils.lerp(center.y - 9, center.y, rise);
        emit(name, 2, () =>
          particle({
            position: [center.x + (Math.random() - 0.5) * 0.1, y - Math.random() * 0.25, center.z],
            direction: [Math.random() - 0.5, -1, Math.random() - 0.5],
            speed: [0.4],
            scale: [0.27, 0.27, 0.27],
            lifetime: [now, 0.35 + Math.random() * 0.3],
            colorStart: "#fff4d6",
            colorEnd: main,
          }),
        );
        continue;
      }

      // ② 터짐: 글자 모양으로 가는 불꽃 + 사방으로 튀는 불꽃 + 번쩍임
      if (state.stage < 2) {
        state.stage = 2;
        state.burstAt = now;
        state.nextTrail = now;
        const position: [number, number, number] = [center.x, center.y, center.z];
        const haloFrom = count - detail.halo;
        let i = 0;
        emit(name, count, () => {
          const k = i++;
          const halo = k >= haloFrom;
          return particle({
            position,
            direction: [sparks[k * 5], sparks[k * 5 + 1], sparks[k * 5 + 2]],
            speed: [sparks[k * 5 + 3]],
            scale: halo ? [0.3, 0.3, 0.3] : [0.33, 0.33, 0.33],
            lifetime: [now, sparks[k * 5 + 4]],
            colorStart: "#ffffff", // 터진 직후는 하얗게 뜨겁고, 곧 제 색이 됩니다
            colorEnd: halo ? extra : main,
          });
        });
        if (night) {
          emit(name, 1, () => particle({ position, scale: [4, 4, 4], lifetime: [now, 0.3], colorStart: "#fff6e0", colorEnd: extra }));
        }
      }

      // ②-2 퍼져 나가는 동안 지나간 자리에 불티를 남깁니다 → 줄기처럼 이어져 보입니다
      const age = now - state.burstAt;
      if (age > TIMING.trail) {
        state.stage = 3;
        continue;
      }
      if (now < state.nextTrail || age <= 0) continue;
      state.nextTrail = now + detail.trailEvery;
      const drop = 0.5 * GRAVITY * age * age;
      let i = 0;
      emit(name, count, () => {
        const k = i++;
        const life = sparks[k * 5 + 4];
        const reach = easeOut(age / life) * life * sparks[k * 5 + 3];
        return particle({
          position: [center.x + sparks[k * 5] * reach, center.y + sparks[k * 5 + 1] * reach + drop, center.z + sparks[k * 5 + 2] * reach],
          scale: [0.21, 0.21, 0.21],
          lifetime: [now, TIMING.trailLife * (0.6 + Math.random() * 0.8)],
          colorStart: main,
          colorEnd: "#ffb347",
        });
      });
    }

    core.update(now);
  });

  return <primitive object={core.getMesh()} />;
}
