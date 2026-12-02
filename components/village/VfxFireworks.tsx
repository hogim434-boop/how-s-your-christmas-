"use client";

// 대왕별이 달리면(10단계) 트리 뒤쪽 하늘에서 계속 터지는 폭죽입니다.
// 11.29 사용자 요청: 직접 만든 폭죽이 어색함 → 공개된 입자 효과 엔진으로 다시 만들기.
//
// 쓰는 것
//   - 엔진: wawa-vfx-vanilla (MIT). React Three Fiber용 "wawa-vfx"의 알맹이와 같은 엔진입니다.
//     (wawa-vfx 본체는 조절 창 도구 leva까지 함께 딸려 와서, 알맹이만 설치했습니다)
//   - 불꽃 그림: Kenney Particle Pack (CC0). 부드럽게 번지는 빛 그림을 입자 하나하나에 입힙니다.
//
// 💡 입자(particle): 불꽃 한 점. 엔진은 "어디서, 어느 쪽으로, 얼마나 빠르게, 몇 초 동안"만 알려 주면
//    그 뒤의 움직임은 그래픽 카드가 알아서 계산합니다.
//
// 한 발이 터지는 순서
//   ① 쏘아 올림: 불씨가 올라가며 지나간 자리에 불티를 남깁니다 (진짜 꼬리)
//   ② 번쩍: 꼭대기에서 흰 빛이 한 번 번쩍합니다 (밤에만)
//   ③ 퍼짐: 불꽃이 빠르게 튀어나갔다가 느려집니다. 지나간 자리마다 불티가 남아 줄기가 됩니다
//   ④ 떨어짐: 아래로 처지며 반짝반짝 깜빡이다 사라집니다
//
// 가볍게 만드는 방법
//   - 모든 폭죽의 모든 입자를 한 덩어리(InstancedMesh)로 한 번에 그립니다 → 그리기 명령 1번
//   - 휴대폰에서는 쏘는 자리와 불꽃 수, 불티를 남기는 횟수를 줄입니다
//   - 진짜 조명은 쓰지 않습니다. 번쩍임도 밝은 입자 하나입니다 (가짜 빛)

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { AppearanceMode, RenderMode, VFXParticlesCore, vfxStore, type EmitCallbackSettings } from "wawa-vfx-vanilla";
import { TREE_HEIGHT } from "@/lib/village/layout";
import { useNight } from "./nightContext";

/** 폭죽 모양 */
type ShellShape = "chrysanthemum" | "willow" | "ring";

/** 모양마다의 성질: 불꽃 수, 퍼지는 크기, 떠 있는 시간(초), 불티(꼬리)가 남는 시간(초) */
const SHAPES: Record<ShellShape, { heads: number; radius: number; duration: number; trail: number }> = {
  // 국화: 둥글게 꽉 찬 기본 모양
  chrysanthemum: { heads: 90, radius: 5.2, duration: 2.2, trail: 0.55 },
  // 버들: 오래 떠서 길게 늘어져 흘러내리는 모양
  willow: { heads: 60, radius: 4.4, duration: 3.2, trail: 1.1 },
  // 고리: 가운데가 빈 원 + 안쪽의 작은 속불꽃
  ring: { heads: 80, radius: 5.0, duration: 2.0, trail: 0.45 },
};

/**
 * 폭죽을 쏘는 자리 7곳 (트리 뒤쪽 = z가 음수). x·height는 터지는 위치, delay·period는 박자입니다.
 * 박자를 서로 어긋나게 해서 하늘에 늘 서너 발이 보입니다.
 */
/** 폭죽 쏘는 자리 하나 (x·z는 터지는 자리, height는 트리 높이 위로 얼마나, delay·period는 박자) */
export type FireworkShell = { shape: ShellShape; x: number; height: number; z: number; delay: number; period: number };

const SHELLS: FireworkShell[] = [
  { shape: "chrysanthemum", x: -6.2, height: 2.5, z: -5, delay: 0, period: 4.3 },
  { shape: "ring", x: -3.4, height: 7, z: -7, delay: 1.7, period: 4.7 },
  { shape: "willow", x: 0.5, height: 8.5, z: -9, delay: 3.1, period: 5.3 },
  { shape: "chrysanthemum", x: 3.6, height: 6.5, z: -7, delay: 0.9, period: 4.9 },
  { shape: "ring", x: 6.4, height: 3, z: -5, delay: 2.4, period: 5.1 },
  { shape: "willow", x: -5, height: 9.5, z: -10, delay: 3.8, period: 5.9 },
  { shape: "chrysanthemum", x: 5.2, height: 10, z: -10, delay: 2.0, period: 5.6 },
];

/** 색 조합 5가지 [겉 색, 속 색]. 터질 때마다 다음 조합으로 넘어갑니다 */
const PALETTES: [string, string][] = [
  ["#ff5a5f", "#ffd166"], // 빨강 + 금
  ["#5ee08a", "#f4fff0"], // 초록 + 흰
  ["#6cb4ff", "#ff8fc7"], // 파랑 + 분홍
  ["#ffc94d", "#ff8a3d"], // 금 + 주황
  ["#b28dff", "#7ef0ff"], // 보라 + 하늘
];

/**
 * 움직임 설정
 * rise: 쏘아 올리는 시간(초) / gravity: 아래로 처지는 세기 / jitter: 터지는 자리가 매번 달라지는 폭
 * full·lite: 컴퓨터용·휴대폰용 (쏘는 자리 수, 불꽃 수 비율, 불티를 남기는 간격(초), 입자 최대 개수)
 * 💡 입자 자리는 돌려 쓰기 때문에, 동시에 떠 있는 입자보다 넉넉해야 날아가던 불꽃이 덮어써지지 않습니다
 */
const SHOW = {
  rise: 0.9,
  gravity: -1.5,
  jitter: 1.2,
  full: { shells: 7, heads: 1, trailEvery: 0.07, particles: 14000 },
  lite: { shells: 5, heads: 0.65, trailEvery: 0.11, particles: 6000 },
};

/**
 * 엔진에 등록하는 이름을 만들 때마다 다르게 붙입니다.
 * 💡 밤/아침이 바뀌면 입자 묶음을 새로 만들고 옛것을 치우는데, 이름이 같으면 옛것을 치울 때 새것의 등록까지 지워집니다
 */
let serial = 0;
const nextName = () => `village-fireworks-${serial++}`;
const ZERO: [number, number, number] = [0, 0, 0];

/** 엔진의 "처음엔 빠르고 점점 느려지는" 움직임과 같은 식 (불티를 남길 자리를 우리도 계산해야 해서) */
const easeOut = (p: number) => 1 - (1 - p) ** 3;

/** 날아가는 불꽃 한 발의 기록 */
type Burst = {
  start: number;
  duration: number;
  trail: number;
  center: THREE.Vector3;
  /** 불꽃마다 [방향 x, y, z, 빠르기] */
  heads: Float32Array;
  colors: string[];
  nextTrail: number;
};
/** 쏘는 자리 하나의 상태 */
type Launcher = { next: number; count: number; rising: null | { start: number; from: THREE.Vector3; to: THREE.Vector3; palette: number } };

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

/** dim = true면 밤 폭죽을 절반 밝기로 그립니다 (12.25 연출 때 앞의 "Merry Christmas" 글자 폭죽이 묻히지 않게) */
/**
 * shells: 쏘는 자리 목록을 바꿀 때만 줍니다 (퍼즐 그림 촬영용, components/village/puzzle). 안 주면 마을의 7곳
 */
export function VfxFireworks({ dim = false, shells = SHELLS }: { dim?: boolean; shells?: readonly FireworkShell[] }) {
  const night = useNight();
  const intensity = night ? (dim ? 1.0 : 2.0) : 1;

  // 엔진의 입자 묶음. 밤/아침이 바뀌면 새로 만듭니다 (빛을 섞는 방식이 달라서)
  const { core, name, detail } = useMemo(() => {
    // 손가락으로 쓰는 기기(휴대폰·태블릿)면 가벼운 설정을 씁니다
    const detail = window.matchMedia("(pointer: coarse)").matches ? SHOW.lite : SHOW.full;
    const glow = new THREE.TextureLoader().load("/textures/particles/glow.png");
    const name = nextName();
    const core = new VFXParticlesCore(
      name,
      {
        nbParticles: detail.particles,
        renderMode: RenderMode.Billboard, // 늘 카메라를 보는 납작한 그림
        appearance: AppearanceMode.Square,
        gravity: [0, SHOW.gravity, 0],
        easeFunction: "easeOutCubic", // 처음엔 빠르게, 점점 느리게
        fadeSize: [0.02, 0.75],
        fadeAlpha: [0, 0.8],
        frustumCulled: false, // 입자 위치를 그래픽 카드가 정하므로 "화면 밖이라 생략"하는 판단을 끕니다
        // 밤: 빛을 더해서 겹칠수록 밝게 / 아침: 밝은 하늘에 묻히지 않게 색을 그대로 얹기
        blendingMode: night ? THREE.AdditiveBlending : THREE.NormalBlending,
        shadingHooks: {
          customVaryings: "varying float vSeed;",
          vertexBeforeOutput: "vSeed = float(gl_InstanceID);",
          fragmentBeforeOutput: /* glsl */ `
            // 사라져 갈수록 입자마다 제각각 깜빡입니다 (타들어 가는 불티)
            float blink = step(0.45, fract(sin(vSeed * 12.9898 + floor(uTime * 16.0) * 78.233) * 43758.5453));
            finalColor *= mix(1.0, 0.35 + 0.9 * blink, smoothstep(0.55, 0.95, vProgress));
            ${night ? "finalColor += tex.a * tex.a * 0.5 * (1.0 - vProgress);" : "alpha = min(1.0, alpha * 2.6);"}
          `,
        },
      },
      undefined,
      glow,
    );
    return { core, name, detail };
  }, [night]);
  useEffect(() => () => core.dispose(), [core]);
  useEffect(() => core.updateSettings({ intensity }), [core, intensity]);

  const launchers = useRef<Launcher[] | null>(null);
  const bursts = useRef<Burst[]>([]);
  const lastTime = useRef(0);

  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    const emit = vfxStore.getState().emit;
    // 화면을 오래 떠났다 돌아왔으면 박자를 새로 잡습니다 (밀린 폭죽이 한꺼번에 터지지 않게)
    if (!launchers.current || now - lastTime.current > 1.5) {
      launchers.current = shells.slice(0, detail.shells).map((s) => ({ next: now + s.delay, count: 0, rising: null }));
      bursts.current = [];
    }
    lastTime.current = now;

    launchers.current.forEach((launcher, index) => {
      const shell = shells[index];
      const shape = SHAPES[shell.shape];

      // ① 쏘아 올리기 시작
      if (!launcher.rising && now >= launcher.next) {
        const j = () => (Math.random() - 0.5) * 2 * SHOW.jitter;
        const to = new THREE.Vector3(shell.x + j(), TREE_HEIGHT + shell.height + j() * 0.6, shell.z + j() * 0.5);
        // 땅에서는 터지는 자리보다 조금 안쪽에서 출발 → 바깥으로 살짝 기울어 올라갑니다
        launcher.rising = { start: now, from: new THREE.Vector3(to.x * 0.7, 0.5, to.z), to, palette: (index + launcher.count) % PALETTES.length };
        launcher.next = now + shell.period;
        launcher.count++;
      }
      const rising = launcher.rising;
      if (!rising) return;
      const t = (now - rising.start) / SHOW.rise;

      if (t < 1) {
        // 올라가는 불씨: 지금 자리에 불티 두어 개를 떨굽니다
        const at = rising.from.clone().lerp(rising.to, easeOut(t));
        emit(name, 2, () =>
          particle({
            position: [at.x + (Math.random() - 0.5) * 0.12, at.y - Math.random() * 0.3, at.z],
            direction: [Math.random() - 0.5, -1, Math.random() - 0.5],
            speed: [0.5],
            scale: [0.32, 0.32, 0.32],
            lifetime: [now, 0.45 + Math.random() * 0.35],
            colorStart: "#fff4d6",
            colorEnd: "#ff9d3c",
          }),
        );
        return;
      }

      // ②③ 터짐
      launcher.rising = null;
      const [outer, inner] = PALETTES[rising.palette];
      const count = Math.round(shape.heads * detail.heads);
      const heads = new Float32Array(count * 4);
      const colors: string[] = [];
      // 고리 모양은 바깥 약 3분의 2는 기울어진 원 위에, 나머지 안쪽은 작은 공 모양으로
      const ringCount = shell.shape === "ring" ? Math.round(count * 0.64) : 0;
      const tilt = 0.5 + Math.random() * 0.8;
      const spin = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        let d: [number, number, number];
        let power = 1;
        let isInner = false;
        if (i < ringCount) {
          const a = (i / ringCount) * Math.PI * 2;
          d = [Math.cos(a), Math.sin(a) * Math.cos(tilt), Math.sin(a) * Math.sin(tilt)];
        } else {
          // 황금각으로 공 표면에 고르게 퍼뜨리기 + 빠르기를 조금씩 다르게 (자연스러운 흩어짐)
          const n = count - ringCount;
          const k = i - ringCount;
          const y = 1 - (k / Math.max(1, n - 1)) * 2;
          const r = Math.sqrt(Math.max(0, 1 - y * y));
          const phi = k * 2.399963 + spin;
          d = [Math.cos(phi) * r, y, Math.sin(phi) * r];
          power = shell.shape === "ring" ? 0.42 : 0.78 + Math.random() * 0.22;
          isInner = shell.shape === "ring" || k % 3 === 0;
        }
        // 엔진은 "빠르기 × 떠 있는 시간"만큼 나아가므로, 원하는 크기에서 빠르기를 거꾸로 구합니다
        heads.set([d[0], d[1], d[2], (shape.radius * power) / shape.duration], i * 4);
        colors.push(isInner ? inner : outer);
      }
      const center = rising.to;
      const position: [number, number, number] = [center.x, center.y, center.z];
      let i = 0;
      emit(name, count, () => {
        const k = i++;
        return particle({
          position,
          direction: [heads[k * 4], heads[k * 4 + 1], heads[k * 4 + 2]],
          speed: [heads[k * 4 + 3]],
          scale: [0.6, 0.6, 0.6],
          lifetime: [now, shape.duration],
          colorStart: "#ffffff", // 터진 직후는 하얗게 뜨겁고, 곧 제 색이 됩니다
          colorEnd: colors[k],
        });
      });
      // 번쩍임 (밤에만): 큰 입자 하나가 잠깐 켜졌다 꺼집니다
      if (night) {
        emit(name, 1, () => particle({ position, scale: [7, 7, 7], lifetime: [now, 0.35], colorStart: "#fff6e0", colorEnd: inner }));
      }
      bursts.current.push({ start: now, duration: shape.duration, trail: shape.trail, center, heads, colors, nextTrail: now });
    });

    // ③④ 퍼지는 불꽃이 지나간 자리에 불티를 남깁니다 → 줄기처럼 이어져 보입니다
    bursts.current = bursts.current.filter((b) => now - b.start < b.duration * 0.6);
    for (const b of bursts.current) {
      if (now < b.nextTrail) continue;
      b.nextTrail = now + detail.trailEvery;
      const age = now - b.start;
      const travelled = easeOut(age / b.duration) * b.duration;
      const drop = 0.5 * SHOW.gravity * age * age;
      let i = 0;
      emit(name, b.colors.length, () => {
        const k = i++;
        const reach = travelled * b.heads[k * 4 + 3];
        return particle({
          position: [b.center.x + b.heads[k * 4] * reach, b.center.y + b.heads[k * 4 + 1] * reach + drop, b.center.z + b.heads[k * 4 + 2] * reach],
          scale: [0.26, 0.26, 0.26],
          lifetime: [now, b.trail * (0.7 + Math.random() * 0.6)],
          colorStart: b.colors[k],
          colorEnd: "#ffb347", // 식으면서 주황빛 불티로
        });
      });
    }

    core.update(now);
  });

  return <primitive object={core.getMesh()} />;
}
