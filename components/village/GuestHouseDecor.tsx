"use client";

// 마을 밖 편지로 바뀌는 "내 집" 꾸미기입니다. (안 B "과자집으로 변해 가는 집", 12.3)
// 받은 밖 편지 수 1·3·5·7·10통에서 집이 한 단계씩 바뀝니다 (단계 계산: lib/guest/levels.ts).
// 앞 단계의 꾸밈은 다음 단계에도 남습니다.
//  - Lv1: 창문 불빛(밝힌 색 + 빛 번짐, 진짜 조명 없음) · 현관 리스 · 문 옆 랜턴
//  - Lv2: 사탕 줄무늬 지붕(House.tsx) · 지붕 테두리 전구 줄 · 분홍 솜사탕 연기(ChimneySmoke.tsx)
//  - Lv3: 쿠키 벽(House.tsx) · 처마 아이싱 · 지붕 젤리 · 사탕 문 · 지팡이 사탕 · 진저브레드 맨
//  - Lv4: 과자 탑(House.tsx, 충돌은 collision.ts) · 롤리팝 정원 · 랜턴 길
//  - Lv5: 황금 지붕(House.tsx) · 지붕 위 큰 별 · 오로라 · 반짝이 가루
// 장식 모양과 자리는 guestHouseShapes.ts, 색·탑 자리 같은 값은 lib/guest/houseLooks.ts에 있습니다.
// 2D 짝 그림: components/guest/HouseLevelPicture.tsx
//
// ⚡ 대왕 트리 장식과 같은 방법으로 가볍게 그립니다 (자세한 설명은 guestHouseShapes.ts 맨 위)
//  - 집이 몇 채든, 단계가 어떻게 섞여 있든 그리기 명령은 늘 5번입니다:
//      장식 묶음 1 (BatchedMesh) + 빛나는 것 묶음 1 (BatchedMesh) + 창문 빛 번짐 1 + 반짝이 점 덩어리 1 + 오로라 1
//  - 묶음에는 "단계 모양"만 넣고, 집마다 "어느 단계 모양을 어디에"만 적습니다. 실제로 쓰인 단계 모양만 만듭니다.
//  - 반짝이와 별 둘레 빛은 모두 합쳐 점 덩어리 하나로 그리고, 반짝임은 그래픽 카드(셰이더)가 계산합니다.

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { GUEST_MODELS } from "@/lib/guest/houseLooks";
import type { HouseSlot } from "@/lib/village/layout";
import { modelUrl } from "./Kit";
import { placement } from "./InstancedKit";
import { useNight } from "./nightContext";
import { POINT_SIZE, setUniform, softDot, useParticleMaterial } from "./particles";
import {
  STAR_POS,
  WINDOW,
  WINDOWS,
  glowShape,
  guestGlowMaterial,
  guestPropsMaterial,
  propsShape,
  type GuestModelScenes,
} from "./guestHouseShapes";

interface GuestHouseDecorProps {
  /** 집 자리 (주민 순서대로) */
  slots: HouseSlot[];
  /** 집마다의 단계 (slots와 같은 순서, 0~5) */
  levels: readonly number[];
}

const MODEL_KEYS = ["wreath", "lanternMini", "lantern", "candyCane", "gingerbread"] as const;
const MODEL_URLS = MODEL_KEYS.map((k) => modelUrl("kaykit", GUEST_MODELS[k]));

// ───────── 단계 모양 묶음 (BatchedMesh) ─────────

/** 단계 모양은 처음 필요할 때 한 번 만들어 둡니다 (빛나는 것은 밤·낮 따로) */
const shapeCache = new Map<string, THREE.BufferGeometry | null>();
function cachedShape(key: string, make: () => THREE.BufferGeometry | null): THREE.BufferGeometry | null {
  if (!shapeCache.has(key)) shapeCache.set(key, make());
  return shapeCache.get(key)!;
}

/** 묶음에 넣을 것: 집 자리 행렬 + 그 집이 가진 단계 모양들 */
type Placed = { house: THREE.Matrix4; shape: THREE.BufferGeometry };

/** 정리를 미뤄 둔 묶음 (개발 모드가 붙였다 뗐다 다시 붙일 때 망가진 묶음을 쓰지 않게. TreeOrnaments와 같은 방법) */
const pendingDispose = new WeakMap<THREE.BatchedMesh, ReturnType<typeof setTimeout>>();

/**
 * 여러 집의 여러 단계 모양을 그리기 명령 1번으로 그립니다.
 * 목록이 바뀔 때(편지로 단계가 오를 때, 밤·낮이 바뀔 때)만 다시 만들고, 장면마다는 아무 계산도 하지 않습니다.
 */
function ShapeBatch({ placed, material }: { placed: Placed[]; material: THREE.Material }) {
  const mesh = useMemo(() => {
    if (placed.length === 0) return null;
    const shapes = [...new Set(placed.map((p) => p.shape))];
    const vertices = shapes.reduce((sum, g) => sum + g.getAttribute("position").count, 0);
    const indices = shapes.reduce((sum, g) => sum + (g.index?.count ?? 0), 0);
    const batch = new THREE.BatchedMesh(placed.length, vertices, indices, material);
    // 정렬은 하지 않습니다 (불투명이라 이득이 없음). 화면 밖 집은 건너뜁니다(집마다 범위 검사, 많아야 수십 개)
    batch.sortObjects = false;
    const ids = new Map(shapes.map((g) => [g, batch.addGeometry(g)]));
    for (const p of placed) batch.setMatrixAt(batch.addInstance(ids.get(p.shape)!), p.house);
    return batch;
  }, [placed, material]);
  useEffect(() => {
    if (!mesh) return;
    clearTimeout(pendingDispose.get(mesh));
    return () => {
      pendingDispose.set(
        mesh,
        setTimeout(() => mesh.dispose()),
      );
    };
  }, [mesh]);
  return mesh ? <primitive object={mesh} /> : null;
}

// ───────── 창문 빛 번짐 ─────────

const windowPlane = new THREE.PlaneGeometry(1, 1);
const WINDOW_HALO = new THREE.Color("#ffa04a");

/** 창 둘레로 번지는 빛 (창 판은 빛나는 것 묶음에 있음). 모든 집이 그리기 명령 1번 */
function WindowHalos({ houses }: { houses: THREE.Matrix4[] }) {
  const halos = useRef<THREE.InstancedMesh>(null);
  const night = useNight();
  const count = houses.length * WINDOWS.length;
  useLayoutEffect(() => {
    const h = halos.current;
    if (!h) return;
    const m = new THREE.Matrix4();
    const size = new THREE.Matrix4().makeScale(WINDOW.w * 3.2, WINDOW.h * 3.2, 1).setPosition(0, 0, 0.03);
    let n = 0;
    for (const house of houses) for (const win of WINDOWS) h.setMatrixAt(n++, m.copy(house).multiply(win).multiply(size));
    h.instanceMatrix.needsUpdate = true;
    h.computeBoundingSphere();
  }, [houses]);
  if (count === 0) return null;
  return (
    <instancedMesh key={count} ref={halos} args={[windowPlane, undefined, count]}>
      <meshBasicMaterial
        map={softDot()}
        color={WINDOW_HALO}
        transparent
        opacity={night ? 0.6 : 0.28}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

// ───────── Lv5: 반짝이·오로라 ─────────

/** 집 하나당 반짝이 가루 수 (별 둘레 빛 1개 포함) */
const SPARKLES_PER_HOUSE = 36;

/** 반짝이 가루 + 별 둘레 빛: 금빛 알갱이가 집 둘레에서 반짝반짝 (모든 황금 집이 그리기 명령 1번) */
function GoldSparkles({ houses }: { houses: THREE.Matrix4[] }) {
  const night = useNight();
  const geometry = useMemo(() => {
    const count = houses.length * SPARKLES_PER_HOUSE;
    const positions = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const big = new Float32Array(count);
    const v = new THREE.Vector3();
    let n = 0;
    for (const h of houses) {
      for (let i = 0; i < SPARKLES_PER_HOUSE; i++, n++) {
        if (i === 0) {
          // 첫 알갱이는 별 둘레로 크게 번지는 빛
          v.copy(STAR_POS).applyMatrix4(h);
          big[n] = 1;
        } else {
          // 나머지는 집 둘레 둥근 지붕 모양 공간에 흩뿌림 (같은 집은 늘 같은 자리: 사인 값으로 만든 가짜 무작위)
          const a = Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
          const b = Math.abs(Math.sin(n * 78.233) * 12543.123) % 1;
          const c = Math.abs(Math.sin(n * 39.425) * 24634.634) % 1;
          const angle = a * Math.PI * 2;
          const r = 2.6 + b * 2.4;
          v.set(Math.cos(angle) * r, 0.6 + c * 5.2, Math.sin(angle) * r).applyMatrix4(h);
        }
        positions.set([v.x, v.y, v.z], n * 3);
        phase[n] = (n * 0.618) % 1;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("phase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("big", new THREE.BufferAttribute(big, 1));
    return g;
  }, [houses]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  const material = useParticleMaterial(
    /* glsl */ `
      ${POINT_SIZE}
      uniform float time;
      attribute float phase;
      attribute float big;
      varying float vAlpha;
      varying float vBig;
      void main() {
        vec3 p = position;
        // 작은 알갱이는 천천히 떠오르며 반짝입니다
        p.y += (1.0 - big) * sin(time * 0.6 + phase * 20.0) * 0.25;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float twinkle = 0.5 + 0.5 * sin(time * (2.0 + phase * 3.0) + phase * 40.0);
        gl_PointSize = worldSize(mix(0.22 + twinkle * 0.18, 2.2 + twinkle * 0.3, big), mv);
        vAlpha = mix(twinkle, 0.55, big);
        vBig = big;
      }
    `,
    /* glsl */ `
      uniform sampler2D map;
      uniform float amount;
      varying float vAlpha;
      varying float vBig;
      void main() {
        float a = texture2D(map, gl_PointCoord).a;
        vec3 color = mix(vec3(1.0, 0.93, 0.6), vec3(1.0, 0.78, 0.3), vBig);
        gl_FragColor = vec4(color * amount, a * vAlpha);
        #include <colorspace_fragment>
      }
    `,
    { amount: { value: 1 } },
    THREE.AdditiveBlending,
  );
  // 밤에는 더 밝게 (빛 번짐이 퍼지게)
  useFrame(() => setUniform(material, "amount", night ? 1.6 : 0.55));
  if (houses.length === 0) return null;
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

/** 오로라 띠: 집 뒤 하늘에 일렁이는 초록·보라 빛 커튼 (집 하나에 띠 하나, 모두 그리기 명령 1번) */
const auroraGeometry = new THREE.PlaneGeometry(9, 3.2, 48, 1);
function Auroras({ houses }: { houses: THREE.Matrix4[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const night = useNight();
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 }, amount: { value: 0.6 } },
        vertexShader: /* glsl */ `
          uniform float time;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            // 띠를 집 쪽으로 둥글게 휘고, 천천히 물결치게 합니다
            p.z += -0.06 * p.x * p.x + sin(p.x * 0.9 + time * 0.7) * 0.35;
            p.y += sin(p.x * 0.6 - time * 0.5) * 0.25;
            vec4 world = vec4(p, 1.0);
            #ifdef USE_INSTANCING
              world = instanceMatrix * world;
            #endif
            gl_Position = projectionMatrix * modelViewMatrix * world;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float time;
          uniform float amount;
          varying vec2 vUv;
          void main() {
            vec3 green = vec3(0.35, 1.0, 0.7);
            vec3 violet = vec3(0.7, 0.45, 1.0);
            vec3 color = mix(green, violet, smoothstep(0.2, 1.0, vUv.y + 0.15 * sin(vUv.x * 9.0 + time)));
            // 아래는 또렷하고 위로 갈수록 흐려지는 커튼 모양 + 세로 줄무늬가 흐르듯
            float curtain = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
            float rays = 0.55 + 0.45 * sin(vUv.x * 30.0 + time * 1.3 + sin(vUv.x * 7.0 - time) * 2.0);
            float edges = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
            gl_FragColor = vec4(color * amount, curtain * rays * edges * amount);
            #include <colorspace_fragment>
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );
  useLayoutEffect(() => () => material.dispose(), [material]);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    // 집 뒤쪽 위 하늘 (집 앞면이 +z라 뒤는 -z)
    const at = new THREE.Matrix4().makeTranslation(0, 7.2, -3.2);
    houses.forEach((h, i) => m.setMatrixAt(i, h.clone().multiply(at)));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [houses]);
  useFrame(({ clock }) => {
    setUniform(material, "time", clock.elapsedTime);
    setUniform(material, "amount", night ? 0.75 : 0.4);
  });
  if (houses.length === 0) return null;
  return <instancedMesh key={houses.length} ref={mesh} args={[auroraGeometry, material, houses.length]} frustumCulled={false} />;
}

// ───────── 전체 ─────────

export function GuestHouseDecor({ slots, levels }: GuestHouseDecorProps) {
  const night = useNight();
  const gltfs = useGLTF(MODEL_URLS);
  const models = useMemo(
    () => Object.fromEntries(MODEL_KEYS.map((k, i) => [k, gltfs[i].scene])) as unknown as GuestModelScenes,
    [gltfs],
  );

  const groups = useMemo(() => {
    const houses = slots.map((s) => placement([s.x, 0, s.z], s.rotation));
    const props: Placed[] = [];
    const glows: Placed[] = [];
    houses.forEach((house, i) => {
      const level = levels[i] ?? 0;
      for (let lv = 1; lv <= level; lv++) {
        const prop = cachedShape(`props-${lv}`, () => propsShape(lv, models));
        if (prop) props.push({ house, shape: prop });
        const glow = cachedShape(`glow-${lv}-${night}`, () => glowShape(lv, night, models));
        if (glow) glows.push({ house, shape: glow });
      }
    });
    return {
      props,
      glows,
      lit: houses.filter((_, i) => (levels[i] ?? 0) >= 1),
      gold: houses.filter((_, i) => (levels[i] ?? 0) >= 5),
    };
  }, [slots, levels, night, models]);

  return (
    <group>
      <ShapeBatch placed={groups.props} material={guestPropsMaterial()} />
      <ShapeBatch placed={groups.glows} material={guestGlowMaterial()} />
      <WindowHalos houses={groups.lit} />
      <GoldSparkles houses={groups.gold} />
      <Auroras houses={groups.gold} />
    </group>
  );
}
