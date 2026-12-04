"use client";

// 집집마다 굴뚝에서 피어오르는 연기입니다. (11.25 사용자 요청: 아침·밤 모두)
// 예전 시안(real/Atmosphere.tsx의 Smoke)의 움직임을 그대로 옮겼고, 시간대마다 연기 색만 다릅니다.

import { UPPER_FLOOR_LIFT, isTwoStory } from "@/lib/guest/houseLooks";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { HouseSlot } from "@/lib/village/layout";
import type { SkyMode } from "@/lib/village/theme";
import { HOUSE_SCALE } from "./House";
import { POINT_SIZE, useParticleMaterial } from "./particles";

/** 시간대별 연기 색과 진하기 (아침은 옅은 회색, 밤은 달빛 받은 푸른 회색) */
const SMOKE_LOOK: Record<SkyMode, { color: string; amount: number }> = {
  // 시안의 진하기(1)로는 너무 옅어 거의 안 보여서, 모두 진하게 올렸습니다 (11.25 확인 후 수정)
  // 아침: 하얀 눈·하늘 위에서도 보이도록 회색빛
  day: { color: "#9aa5b5", amount: 2.2 },
  night: { color: "#aab3d6", amount: 1.8 },
};


const SMOKE_COUNT = 26;

/**
 * 굴뚝 꼭대기 위치 (집 안쪽 좌표, 앞면 = +z). Kenney 굴뚝 지붕 부품을 재서 얻은 값:
 * 부품 위치(0.5, 1, -0.6) + 굴뚝 꼭대기(0.2, 1.27, 0) → 집 크기 배율을 곱함
 */
const CHIMNEY_TOP: [number, number, number] = [0.7 * HOUSE_SCALE, 2.3 * HOUSE_SCALE, -0.6 * HOUSE_SCALE];

/**
 * 모든 굴뚝의 연기를 한 덩어리로 그립니다 (12.4 집 경량화 ①: 집마다 1번씩 20번 → 1번)
 * 💡 연기 알갱이마다 "어느 굴뚝에서 나왔는지"(origin)를 붙여 두고, 그래픽 장치가 굴뚝 자리에 더해 그립니다.
 *    움직임·색·크기 계산은 예전 집마다 그리던 것과 똑같습니다 (모든 굴뚝이 같은 박자인 것도 예전과 같음)
 */
function SmokeAll({ origins, color, amount }: { origins: [number, number, number][]; color: string; amount: number }) {
  const key = origins.map((o) => o.join(",")).join(";");
  const geometry = useMemo(() => {
    const n = origins.length * SMOKE_COUNT;
    const positions = new Float32Array(n * 3);
    const origin = new Float32Array(n * 3);
    const phase = new Float32Array(n);
    origins.forEach((o, h) => {
      for (let i = 0; i < SMOKE_COUNT; i++) {
        const k = h * SMOKE_COUNT + i;
        phase[k] = i / SMOKE_COUNT;
        origin.set(o, k * 3);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("origin", new THREE.BufferAttribute(origin, 3));
    g.setAttribute("phase", new THREE.BufferAttribute(phase, 1));
    return g;
    // 굴뚝 자리가 바뀔 때만 다시 만듭니다 (key = 자리 글자)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const material = useParticleMaterial(
    /* glsl */ `
      ${POINT_SIZE}
      uniform float time;
      uniform float rise;
      attribute float phase;
      attribute vec3 origin;
      varying float vAlpha;
      void main() {
        // t: 연기 한 덩이의 나이 (0 = 막 나옴, 1 = 사라짐)
        float t = fract(time * 0.1 + phase);
        vec3 p = vec3(0.0);
        p.y = t * 5.0 * rise;
        // 위로 갈수록 바람에 밀려 옆으로 휘어집니다
        p.x = (t * t * 2.6 + sin(t * 7.0 + phase * 30.0) * 0.18 * t) * rise;
        p.z = -t * t * 1.2 * rise;
        vec4 mv = modelViewMatrix * vec4(origin + p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = worldSize((0.35 + t * 2.4) * rise, mv);
        vAlpha = smoothstep(0.0, 0.08, t) * pow(1.0 - t, 1.6);
      }
    `,
    /* glsl */ `
      uniform sampler2D map;
      uniform vec3 color;
      uniform float amount;
      varying float vAlpha;
      void main() {
        float a = texture2D(map, gl_PointCoord).a;
        gl_FragColor = vec4(color, a * vAlpha * 0.32 * amount);
        #include <colorspace_fragment>
      }
    `,
    {
      color: { value: new THREE.Color(color) },
      amount: { value: amount },
      // 사진 촬영(촬영 모드)에서만 짧고 가늘게 (window.__photoSmoke). 평소에는 1
      rise: { value: (typeof window !== "undefined" && window.__photoSmoke) || 1 },
    },
    THREE.NormalBlending,
  );
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

interface ChimneySmokeProps {
  slots: HouseSlot[];
  /** 집마다의 단계 (4단계 2층집은 굴뚝이 한 층 위) */
  levels?: readonly number[];
  sky: SkyMode;
}

/** 모든 집의 굴뚝 연기 */
export function ChimneySmoke({ slots, levels, sky }: ChimneySmokeProps) {
  const look = SMOKE_LOOK[sky];
  // 집 안쪽 좌표 → 마을 좌표로 돌려 옮긴 굴뚝 꼭대기 자리들
  const origins = slots.map((s, i): [number, number, number] => {
    const [x, y0, z] = CHIMNEY_TOP;
    const y = y0 + (isTwoStory(levels?.[i] ?? 0) ? UPPER_FLOOR_LIFT : 0);
    const cos = Math.cos(s.rotation);
    const sin = Math.sin(s.rotation);
    return [s.x + x * cos + z * sin, y, s.z - x * sin + z * cos];
  });
  if (origins.length === 0) return null;
  // key에 sky를 넣어, 시간대가 바뀌면 새 색으로 다시 만듭니다
  return <SmokeAll key={sky} origins={origins} color={look.color} amount={look.amount} />;
}
