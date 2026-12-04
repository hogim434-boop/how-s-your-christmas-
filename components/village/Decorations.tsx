"use client";

// 장식 단계(level 0~10)에 따라 마을에 장식을 얹는 컴포넌트입니다.
// 어떤 단계에 무엇이 보이는지는 lib/decor/decorTable.ts의 표(visibleStages, giftLayout)가 정합니다.
// 여기서는 "각 장식 이름 → 임시 3D 모양"만 연결합니다. (진짜 모델로 바꿀 때 이 파일의 모양만 교체)
// level 0이면 아무것도 그리지 않아서 트리와 광장이 완전히 비어 있습니다.

import type { TreeOrnament } from "@/lib/decor/treeOrnaments";
import { TreeOrnaments } from "./TreeOrnaments";
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit } from "./Kit";
import { SantaDoll } from "./SantaDoll";
import { GallopingReindeer, type Gallop } from "./GallopingReindeer";
import { upgradedMaterial } from "./upgradedOrnaments";
import { PopIn, RevealContext, RevealSparkles, blinkScale, emitSparkle, useInstancedReveal, useReveal, type Reveal } from "./reveal";
import { BULB_COLORS, BulbString, festoonBulbGeometry, stringPoint } from "./BulbString";
import { InstancedKit, placement } from "./InstancedKit";
import { NIGHT_GLOW, useNight } from "./nightContext";
import { VfxFireworks, type FireworkShell } from "./VfxFireworks";
import { softDot } from "./particles";
import { giftLayout, visibleStages } from "@/lib/decor/decorTable";
import {
  LAMP_TOP_Y,
  TREE_HEIGHT,
  treeSurfaceRadius,
  lampPositions,
  type HouseSlot,
} from "@/lib/village/layout";

// ───────── 트리에 거는 장식(오너먼트) ─────────
// 11.30부터 트리 장식은 TreeOrnaments.tsx 가 목록대로 그립니다 (마을 단계에 따라 자동으로 달리고, 주민 누구나 눌러서 디자인을 바꿉니다).
// 자리 40개는 lib/village/treeSlots.ts, 모양은 upgradedOrnaments.ts 의 stagedGeometry 에 있습니다.

/**
 * 밤의 오너먼트 빛 (가짜 빛, 11.25 사용자 요청: 밤에 장식이 밋밋함)
 * self: 장식이 자기 색으로 스스로 빛나는 정도.
 * (장식 뒤에 둥근 빛 번짐 그림도 깔아 봤지만, 사용자 요청으로 뺐습니다)
 */
export const ORNAMENT_NIGHT = { self: 0.55 };

// ───────── 마을 장식 ─────────

/** 가로등 전등줄의 모양 값 */
const LAMP_STRING = {
  /** 가운데가 아래로 처지는 정도 */
  sag: 0.8,
  /** 줄 하나의 전구 수와 전구 크기(유리알 반지름) */
  count: 10,
  size: 0.12,
  /** 전선 굵기(반지름)와 색 */
  wire: 0.022,
  wireColor: "#20262b",
};

/** 가로등 사이를 잇는 전등줄 (1단계): 검은 전선 + 소켓 달린 전구 */
function StringLights() {
  const pairs = useMemo(() => {
    const lamps = lampPositions();
    // 사진 촬영(촬영 모드)에서 숨긴 가로등에 걸린 줄은 빼고 그립니다 (window.__photoHideLamps). 평소에는 모두 그립니다
    const hidden = (typeof window !== "undefined" && window.__photoHideLamps) || [];
    return lamps.flatMap((a, i) => {
      const j = (i + 1) % lamps.length;
      if (hidden.includes(i) || hidden.includes(j)) return [];
      const b = lamps[j];
      return [
        {
          from: [a.x, LAMP_TOP_Y, a.z] as [number, number, number],
          to: [b.x, LAMP_TOP_Y, b.z] as [number, number, number],
        },
      ];
    });
  }, []);
  // 전선: 줄마다 처진 길을 따라 가는 대롱을 만들고, 모두 하나로 합쳐 한 번에 그립니다 (그리기 명령 1번)
  const wire = useMemo(() => {
    const tubes = pairs.map(({ from, to }) => {
      const points = Array.from({ length: 13 }, (_, i) => stringPoint(from, to, LAMP_STRING.sag, i / 12, new THREE.Vector3()));
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, LAMP_STRING.wire, 5, false);
    });
    const merged = mergeGeometries(tubes);
    tubes.forEach((t) => t.dispose());
    return merged;
  }, [pairs]);
  useEffect(() => () => wire.dispose(), [wire]);
  return (
    <group>
      <mesh geometry={wire}>
        <meshStandardMaterial color={LAMP_STRING.wireColor} roughness={0.9} />
      </mesh>
      {pairs.map((p, i) => (
        // 새로 생길 때는 줄마다 차례로, 전구도 하나씩 켜집니다
        <BulbString
          key={i}
          from={p.from}
          to={p.to}
          sag={LAMP_STRING.sag}
          count={LAMP_STRING.count}
          size={LAMP_STRING.size}
          reveal={{ stage: 1, delay: i * 0.22 }}
        />
      ))}
    </group>
  );
}

/**
 * 집 지붕 테두리를 따라 다는 전구 줄 (집 안쪽 좌표 기준. 앞면이 +z) — 11.25 사용자 요청: 시안처럼
 * 지붕 부품을 재서 얻은 값입니다: 처마 끝 x ±2.45·높이 1.75, 용마루(꼭대기) 높이 4.3, 지붕 앞뒤 끝 z ±2.3
 * - 앞 박공(삼각형) 두 변: 왼쪽 처마 → 꼭대기 → 오른쪽 처마
 * - 양옆 처마: 앞에서 뒤로 곧게
 */
const EAVE = { x: 2.45, y: 1.75 };
const RIDGE_Y = 4.3;
const ROOF_Z = 2.3;
const ROOF_LIGHTS: { from: [number, number, number]; to: [number, number, number]; count: number }[] = [
  { from: [-EAVE.x, EAVE.y, ROOF_Z], to: [0, RIDGE_Y, ROOF_Z], count: 9 },
  { from: [0, RIDGE_Y, ROOF_Z], to: [EAVE.x, EAVE.y, ROOF_Z], count: 9 },
  { from: [-EAVE.x, EAVE.y, ROOF_Z], to: [-EAVE.x, EAVE.y, -ROOF_Z], count: 11 },
  { from: [EAVE.x, EAVE.y, ROOF_Z], to: [EAVE.x, EAVE.y, -ROOF_Z], count: 11 },
];

/** 집마다 번갈아 놓는 옆 장식: 장식된 작은 트리 / 눈사람 A / 눈사람 B (KayKit). 위치는 집 안쪽 좌표 */
const SIDE_PROPS = [
  { name: "christmas_tree_decorated", local: placement([3.1, 0, 1.4], 0, 0.6) },
  { name: "snowman_A", local: placement([3.0, 0, 1.6], -0.4, 0.9) },
  { name: "snowman_B", local: placement([3.0, 0, 1.6], -0.4, 0.8) },
] as const;
/** 현관문(왼쪽 칸) 위의 리스. 위치는 집 안쪽 좌표 */
const DOOR_WREATH = placement([-0.95, 1.7, 2.35], 0, 0.55);
/** 집 한 채의 지붕 전구 개수 */
const ROOF_BULBS = ROOF_LIGHTS.reduce((sum, l) => sum + l.count, 0);
/** 지붕 전구 크기 (유리알 반지름). 가로등 전등줄과 같은 전구 모양을 작게 씁니다 */
const ROOF_BULB_SIZE = 0.075;
const ROOF_BULB_SAG = 0.08;

/** 모든 집의 지붕 테두리 전구를 한 번에 그립니다 (집이 많아져도 그리기 명령은 1번) */
/** 집 장식이 생기는 단계와, 새로 생길 때 집 한 채에서 다음 집으로 넘어가는 간격(초) */
const HOUSE_STAGE = 5;
const HOUSE_STEP = 0.15;

function RoofLights({ houses }: { houses: THREE.Matrix4[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const night = useNight();
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const matrix = new THREE.Matrix4();
    const point = new THREE.Vector3();
    const color = new THREE.Color();
    let n = 0;
    for (const house of houses) {
      for (const { from, to, count } of ROOF_LIGHTS) {
        for (let i = 0; i < count; i++) {
          const t = (i + 0.5) / count;
          // 직선 위의 점에서, 가운데일수록 아래로 살짝 내림 (BulbString과 같은 계산)
          const droop = ROOF_BULB_SAG * 4 * t * (1 - t);
          point
            .set(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - droop, from[2] + (to[2] - from[2]) * t)
            .applyMatrix4(house);
          m.setMatrixAt(n, matrix.makeScale(ROOF_BULB_SIZE, ROOF_BULB_SIZE, ROOF_BULB_SIZE).setPosition(point));
          // 밤에는 색을 몇 배로 밝혀서 빛 번짐 효과가 불빛처럼 퍼뜨리게 합니다
          m.setColorAt(n, color.set(BULB_COLORS[i % BULB_COLORS.length]).multiplyScalar(night ? NIGHT_GLOW : 1));
          n++;
        }
      }
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [houses, night]);
  // 새로 생길 때: 집집마다 차례로, 전구가 하나씩 켜집니다
  useInstancedReveal(mesh, {
    stage: HOUSE_STAGE,
    delayOf: (n) => Math.floor(n / ROOF_BULBS) * HOUSE_STEP + (n % ROOF_BULBS) * 0.012,
    seconds: 0.2,
  });

  return (
    <instancedMesh ref={mesh} args={[festoonBulbGeometry(), undefined, houses.length * ROOF_BULBS]} frustumCulled={false}>
      {/* 소켓 달린 전구 모양. vertexColors: 모양에 칠해 둔 명암(검은 소켓)을 전구 색에 곱합니다 */}
      <meshBasicMaterial vertexColors toneMapped={false} />
    </instancedMesh>
  );
}

/**
 * 집 옆 장식 + 현관 리스 + 지붕 테두리 전구 줄
 * ⚡ 집마다 따로 그리지 않고, 같은 모델끼리 모아 한 번에 그립니다 (InstancedKit)
 * 💡 12.3: 원래 마을 진행률 5단계에 모든 집에 달리던 장식입니다. 지금은 진행률과 상관없이
 *    "마을 밖 사람이 스토리 링크로 보낸 편지"를 받은 사람의 집만 꾸미는 데 다시 쓸 예정이라 남겨 둡니다.
 */
export function HouseDecor({ slots }: { slots: HouseSlot[] }) {
  const { houses, wreaths, props } = useMemo(() => {
    // 집마다 "집 안쪽 좌표 → 마을 좌표"로 바꾸는 행렬
    const houses = slots.map((s) => placement([s.x, 0, s.z], s.rotation));
    return {
      houses,
      wreaths: houses.map((h) => h.clone().multiply(DOOR_WREATH)),
      // 옆 장식 종류별로 그 장식을 놓을 집들만 모읍니다
      props: SIDE_PROPS.map((prop, kind) =>
        houses.filter((_, i) => i % SIDE_PROPS.length === kind).map((h) => h.clone().multiply(prop.local)),
      ),
    };
  }, [slots]);

  return (
    <group>
      {/* 새로 생길 때: 집집마다 차례로 톡 나타나고 그 자리에서 반짝임이 터집니다 */}
      <InstancedKit pack="kaykit" name="wreath" matrices={wreaths} reveal={{ stage: HOUSE_STAGE, step: HOUSE_STEP, every: 1, offset: 0, sparkle: 0 }} />
      {SIDE_PROPS.map((prop, kind) => (
        <InstancedKit
          key={prop.name}
          pack="kaykit"
          name={prop.name}
          matrices={props[kind]}
          // 이 장식은 집 세 채마다 하나씩 놓이므로, j번째 조각은 (j × 3 + kind)번째 집의 것입니다
          reveal={{ stage: HOUSE_STAGE, step: HOUSE_STEP, every: SIDE_PROPS.length, offset: kind, sparkle: 1.1 }}
        />
      ))}
      <RoofLights key={houses.length} houses={houses} />
    </group>
  );
}

/** 광장에 놓는 분위기용 소품 (1단계부터): 눈사람과 눈덩이 더미 (KayKit). 0단계는 완전히 비워 둡니다 */
function AmbientProps() {
  // 사진 촬영(촬영 모드)에서만 숨길 수 있습니다 (window.__photoHideAmbient). 평소에는 늘 보입니다
  if (typeof window !== "undefined" && window.__photoHideAmbient) return null;
  const snowman = { a: -1.75, r: 6.4 };
  const pile = { a: -2.5, r: 6.2 };
  return (
    <group>
      <PopIn stage={1} delay={0.3} sparkleY={0.9} position={[Math.sin(snowman.a) * snowman.r, 0, Math.cos(snowman.a) * snowman.r]}>
        <Kit pack="kaykit" name="snowman_A" scale={1.1} rotation={[0, Math.PI / 3, 0]} />
      </PopIn>
      <PopIn stage={1} delay={0.5} sparkleY={0.4} position={[Math.sin(pile.a) * pile.r, 0, Math.cos(pile.a) * pile.r]}>
        <Kit pack="kaykit" name="snowball_pile" scale={1.2} />
      </PopIn>
    </group>
  );
}

/** 썰매에 실린 선물 더미 (KayKit 선물 모델). 앞자리에 산타가 앉아서 선물은 뒤쪽으로 몰아 실었습니다 */
function SledLoad() {
  return (
    <group position={[0, 0.3, -0.62]}>
      <Kit pack="kaykit" name="present_D_green" scale={0.8} position={[0, 0, -0.1]} />
      <Kit pack="kaykit" name="present_A_red" scale={0.7} position={[0.1, 0.8, -0.1]} rotation={[0, 0.5, 0]} />
      <Kit pack="kaykit" name="present_sphere_B_green" scale={0.6} position={[-0.22, 0, 0.42]} />
    </group>
  );
}

/** 광장의 루돌프 썰매와 산타 (7단계): 루돌프·썰매는 Kenney, 선물 짐은 KayKit, 산타 인형은 직접 만든 것(SantaDoll.tsx) */
const SANTA_ANGLE = -0.95; // 광장 왼쪽 앞
const SANTA_RADIUS = 6.4;
/**
 * 썰매 비행 (12.25 연출). 11.29 사용자 요청: 더 역동적으로, 실제로 날아가는 것처럼 / 트리 근처가 아니라 하늘에서.
 *  - height·wave  : 나는 높이의 가운데 값(트리 꼭대기보다 위)과, 한 바퀴에 두 번 오르내리는 폭 (솟구쳤다 내리꽂기)
 *  - out·sway     : 광장 자리보다 얼마나 바깥으로 넓게 도는지와, 그 폭이 넓어졌다 좁아지는 정도
 *                   (넓게 돌아서 화면 옆으로 빠져나갔다가 하늘 저편에서 다시 나타납니다)
 *  - speed        : 한 바퀴 도는 빠르기(초당 라디안). 내려갈 때 빨라지고 올라갈 때 느려집니다
 *  - climb        : 떠오르는 빠르기 (작을수록 길게 날아오름)
 *  - bank         : 도는 쪽으로 몸을 기울이는 각도 / maxPitch: 고개를 들고 숙이는 최대 각도
 *  - stride       : 루돌프가 발을 구르는 빠르기(초당 라디안, 9 ≈ 1초에 한 번 반)
 *  - gallop       : 달리는 듯 위아래로 흔들리는 폭 / dust: 뒤로 반짝이 가루를 뿌리는 간격(초)
 */
const SANTA_FLIGHT = {
  height: TREE_HEIGHT + 5.5,
  wave: 2.4,
  out: 4.2,
  sway: 1.4,
  speed: 0.8,
  climb: 0.3,
  bank: 0.34,
  maxPitch: 0.6,
  gallop: 0.12,
  stride: 9,
  dust: 0.09,
};
/** 썰매 꽁무니 자리 (썰매 기준). 여기서 반짝이 가루가 나옵니다 */
const SLED_TAIL = new THREE.Vector3(0, 0.6, -1.4);
function SantaRudolph({ flying }: { flying: boolean }) {
  const x = Math.sin(SANTA_ANGLE) * SANTA_RADIUS;
  const z = Math.cos(SANTA_ANGLE) * SANTA_RADIUS;
  // 광장 둘레를 따라(접선 방향) 서 있게 돌림
  const rotation = Math.atan2(Math.cos(SANTA_ANGLE), -Math.sin(SANTA_ANGLE));
  // 비행은 묶음 두 겹으로 만듭니다.
  //  - orbit(바깥): 트리(가운데)를 축으로 돌리고 위로 올립니다. 썰매가 원래 둘레 방향을 보고 서 있어서, 돌리기만 해도 앞으로 나아갑니다
  //  - body(안쪽) : 썰매 자신의 자세입니다. 고개 들기·숙이기, 도는 쪽으로 기울이기, 트리에 다가갔다 멀어지기
  const orbit = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const flight = useRef({ angle: 0, lift: 0, pace: 0, height: 0, pitch: 0, dust: 0 });
  const tail = useRef(new THREE.Vector3());
  // 루돌프의 발 구르기 (GallopingReindeer.tsx가 읽어 갑니다)
  const gallop = useRef<Gallop>({ amount: 0, phase: 0 });
  useFrame(({ clock }, delta) => {
    const g = orbit.current;
    const b = body.current;
    if (!g || !b) return;
    const f = flight.current;
    if (!flying && f.lift === 0 && f.angle === 0) return; // 땅에 서 있을 때는 아무것도 하지 않습니다
    const dt = Math.min(delta, 0.1);
    if (dt <= 0) return; // 멈춘 장면(시간이 흐르지 않음)에서는 계산하지 않습니다
    const fullTurn = Math.PI * 2;
    if (flying) {
      // 이륙: 먼저 땅 위를 달려 속도를 붙이고, 빨라진 뒤에 떠오릅니다
      f.pace = Math.min(1, f.pace + dt * 0.9);
      if (f.pace > 0.45) f.lift = Math.min(1, f.lift + dt * SANTA_FLIGHT.climb);
    } else {
      // 착륙: 돌던 방향 그대로 다음 한 바퀴 지점(원래 자리)까지 가면서 낮아지고 느려집니다
      const left = Math.ceil(f.angle / fullTurn - 1e-6) * fullTurn - f.angle;
      f.lift = Math.min(f.lift, left / 3.2);
      f.pace = Math.min(f.pace, Math.max(0.22, left / 1.4));
      if (left < 0.01) {
        Object.assign(f, { angle: 0, lift: 0, pace: 0, height: 0, pitch: 0 });
        g.rotation.y = 0;
        g.position.y = 0;
        b.position.set(0, 0, 0);
        b.rotation.set(0, 0, 0);
        gallop.current.amount = 0;
        return;
      }
    }
    const ease = f.lift * f.lift * (3 - 2 * f.lift); // 부드럽게 뜨고 내리기
    // 한 바퀴에 두 번 오르내립니다. 내려가는 구간에서는 빨라집니다 (내리꽂는 느낌)
    const swoop = Math.sin(f.angle * 2 - 0.6);
    const climbing = Math.cos(f.angle * 2 - 0.6);
    const turn = SANTA_FLIGHT.speed * f.pace * (1 - 0.3 * climbing * ease);
    const before = f.angle;
    f.angle += dt * turn;
    if (!flying) f.angle = Math.min(f.angle, Math.ceil(before / fullTurn - 1e-6) * fullTurn);

    // 발 구르기: 썰매의 잔 흔들림도 같은 박자에 맞춥니다
    const stride = clock.elapsedTime * SANTA_FLIGHT.stride;
    gallop.current.phase = stride;
    gallop.current.amount = Math.min(1, f.pace * 1.4);
    const height = ease * (SANTA_FLIGHT.height + SANTA_FLIGHT.wave * swoop + SANTA_FLIGHT.gallop * Math.sin(stride));
    // 고개: 오르는 중이면 들고 내려가는 중이면 숙입니다 (실제로 움직인 방향에서 계산)
    // 광장 자리보다 바깥으로 넓게 돕니다 (하늘을 크게 가로지르도록)
    const outward = ease * (SANTA_FLIGHT.out + SANTA_FLIGHT.sway * Math.sin(f.angle));
    const forward = Math.max(1.5, (SANTA_RADIUS + outward) * turn);
    const wanted = THREE.MathUtils.clamp(Math.atan2((height - f.height) / dt, forward), -SANTA_FLIGHT.maxPitch, SANTA_FLIGHT.maxPitch);
    f.pitch += (wanted - f.pitch) * Math.min(1, dt * 6);
    f.height = height;

    g.rotation.y = f.angle;
    g.position.y = height;
    // 💡 썰매의 옆 방향(+x)이 트리 쪽이라, 바깥으로 보내려면 음수로 옮깁니다
    b.position.x = -outward;
    // 💡 x축으로 돌리면 고개가 숙여지므로, 고개를 들려면 반대 부호로 돌립니다
    b.rotation.x = -f.pitch + ease * 0.045 * Math.cos(stride);
    // 도는 쪽(트리 쪽)으로 몸을 기울입니다. 안쪽으로 파고들 때 더 깊게 기울입니다
    b.rotation.z = -ease * (SANTA_FLIGHT.bank - 0.14 * Math.cos(f.angle));

    // 떠 있는 동안 썰매 꽁무니에서 반짝이 가루를 뿌립니다
    f.dust += dt;
    if (ease > 0.08 && f.dust >= SANTA_FLIGHT.dust) {
      f.dust = 0;
      emitSparkle(b.localToWorld(tail.current.copy(SLED_TAIL)), 0.55);
    }
  });
  return (
    <group ref={orbit}>
      <PopIn stage={7} sparkle={2} sparkleY={1.2} position={[x, 0, z]} rotation={[0, rotation, 0]}>
        <group ref={body}>
          <GallopingReindeer gallop={gallop} scale={1.8} position={[0, 0, 1.9]} />
          <Kit name="sled" scale={1.8} position={[0, 0, -0.2]} />
          <SledLoad />
          {/* 썰매 앞자리에 앉은 산타 인형 (루돌프 쪽을 보고 고삐를 잡은 모습) */}
          <SantaDoll position={[0, 0.3, 0.2]} scale={1.05} />
        </group>
      </PopIn>
    </group>
  );
}

// ───────── 트리 전구 줄 (3단계) ─────────
// 11.26 사용자 요청: "동그란 구슬이 한 줄로 고르게 이어진 모습"이 실제 전구 줄 같지 않음 → 진짜 트리에 전구를 감는 방식대로.
// 실제 트리에는 이렇게 답니다:
//  - 가느다란 초록 전선에 작은 꼬마전구가 촘촘히 달려 있고(전선은 잎 색에 묻혀 거의 안 보임)
//  - 줄을 곧게 감지 않고, 가지 위아래로 완만한 S자를 그리며 걸칩니다
//  - 군데군데 가지 안쪽으로 밀어 넣어서, 어떤 전구는 잎 사이로 반쯤 가려져 깊이감이 생깁니다
//  - 전구는 한 방향으로 서 있지 않고 제각각 다른 쪽을 봅니다
// 그리기 명령은 전선 1번 + 전구 전체 1번(InstancedMesh)뿐이라 가볍습니다.

/**
 * 트리 전구 줄 설정
 * bulbs: 전구 수 / turns: 트리를 몇 바퀴 감는지 / from~to: 줄이 걸리는 높이 비율(아래 7% ~ 꼭대기 밑 93%)
 * wave: 위아래로 굽이치는 폭(아래쪽, 위쪽) / waves: 한 바퀴에 몇 번 굽이치는지
 *       (딱 떨어지지 않는 수라야 위아래 층의 굽이가 서로 어긋나 손으로 감은 것처럼 보입니다)
 * out: 잎 표면에서 전선을 띄우는 거리 / tuck: 가지 안쪽으로 밀어 넣는 깊이 / tucks: 한 바퀴에 몇 번 밀어 넣는지
 * wire: 전선 굵기(반지름)
 */
const TREE_LIGHTS = {
  bulbs: 420,
  turns: 9,
  from: 0.07,
  to: 0.93,
  wave: [0.3, 0.12] as const,
  waves: 3.3,
  out: 0.1,
  tuck: 0.42,
  tucks: 4.7,
  wire: 0.014,
};
/** 꼬마전구 크기: 길이, 가장 통통한 곳의 반지름, 소켓 길이·반지름 */
const BULB_SHAPE = { length: 0.2, radius: 0.06, socket: 0.07, socketRadius: 0.04 };
/** 전선 색: 잎에 묻히는 짙은 초록 */
const WIRE_COLOR = "#14301d";
/** 트리 꼬마전구 색 (실제 알록달록 전구 줄의 다섯 가지 색) */
const TREE_BULB_COLORS = ["#ff4a3d", "#ffb52e", "#49d163", "#4aa8ff", "#ff6fb1"];
/** 업그레이드 뒤 전구 줄의 색: 따뜻한 금빛 한 가지 */
const WARM_BULB = "#ffd98a";

/**
 * 꼬마전구 반짝임 — 9단계 업그레이드 불빛(TreeTwinkleLights)과 같은 계열이지만 훨씬 은은한 버전입니다.
 * 전구마다 박자와 시작 지점이 달라서, 한꺼번에 깜빡이지 않고 여기저기서 물결처럼 천천히 밝아졌다 어두워집니다.
 *
 * 밝기 배수 = center ± swing  (1배 = 원래 색 그대로, 아래 숫자를 바꾸면 반짝임이 바로 달라집니다)
 *  - night: 밤. 0.58 ~ 1.26배. 색이 2.6배로 밝혀져 있어서(NIGHT_GLOW) 가장 어두울 때도 빛 번짐(문턱 0.85)이 남습니다.
 *  - day:   낮. 0.78 ~ 1.22배. 낮에는 "꺼진 것처럼" 보이면 어색해서 어두워지는 폭을 작게 하고,
 *           대신 살짝 더 환하게 빛나는 쪽(최대 1.22배)으로 폭을 둡니다.
 *  - "더 약하게" 하려면 swing 을 줄이고, "더 세게" 하려면 swing 을 키웁니다. (너무 키우면 깜빡이는 느낌이 납니다)
 * speedMin / speedRange: 반짝이는 빠르기(1초에 몇 라디안). 전구마다 speedMin ~ speedMin+speedRange 가 나옵니다.
 *   한 번 밝아졌다 어두워지는 데 걸리는 시간 = 6.28 ÷ 빠르기 → 약 1.7초(가장 빠른 전구) ~ 5.2초(가장 느린 전구)
 * phaseSpread: 전구마다 시작 지점을 흩뿌리는 정도. 크게 잡을수록 이웃한 전구끼리 박자가 겹치지 않습니다.
 */
const BULB_TWINKLE = {
  night: { center: 0.92, swing: 0.34 },
  day: { center: 1.0, swing: 0.22 },
  speedMin: 1.2,
  speedRange: 2.4,
  phaseSpread: 60,
};

/** 전선이 지나가는 길. 줄의 처음(0)부터 끝(1)까지 중 f 지점의 좌표를 돌려줍니다 */
function treeLightPoint(f: number, target: THREE.Vector3): THREE.Vector3 {
  const angle = -f * TREE_LIGHTS.turns * Math.PI * 2;
  const t = TREE_LIGHTS.from + f * (TREE_LIGHTS.to - TREE_LIGHTS.from);
  // 위아래로 굽이치는 정도: 아래쪽은 크게, 위쪽은 작게. 두 박자를 섞어 굽이마다 크기가 조금씩 다릅니다
  const wave = TREE_LIGHTS.wave[0] + (TREE_LIGHTS.wave[1] - TREE_LIGHTS.wave[0]) * f;
  const y = t * TREE_HEIGHT + (Math.sin(angle * TREE_LIGHTS.waves) + 0.35 * Math.sin(angle * 1.37 + 1.9)) * wave;
  // 가지 안쪽으로 밀어 넣기: 평소에는 가지 끝에 걸쳐 있다가, 군데군데 잎 속으로 들어갑니다
  const tuck = Math.max(0, Math.sin(angle * TREE_LIGHTS.tucks + 0.8)) ** 2 * TREE_LIGHTS.tuck;
  // 굽이친 뒤의 실제 높이에서 잎 표면을 찾아야 전선이 허공에 뜨지 않습니다
  const r = Math.max(0.05, treeSurfaceRadius(y / TREE_HEIGHT) + TREE_LIGHTS.out - tuck);
  return target.set(Math.sin(angle) * r, y, Math.cos(angle) * r);
}

/** 전선이 지나가는 곡선 (점 여러 개를 부드럽게 이은 선). 전선 모양과 전구 자리 계산에 함께 씁니다 */
function createTreeLightCurve(): THREE.CatmullRomCurve3 {
  const STEPS = 720;
  const points = Array.from({ length: STEPS + 1 }, (_, i) => treeLightPoint(i / STEPS, new THREE.Vector3()));
  const curve = new THREE.CatmullRomCurve3(points);
  // 전구를 "줄 길이 기준으로 같은 간격"에 달기 위해 길이를 촘촘히 재 둡니다
  curve.arcLengthDivisions = 2400;
  return curve;
}

/**
 * 꼬마전구 한 개의 모양: 소켓(아래) + 끝이 둥글게 좁아지는 작은 유리(위).
 * 옆모습 선을 한 바퀴 돌려 만듭니다(LatheGeometry). 원점은 유리와 소켓이 만나는 곳, +y가 전구 끝 방향입니다.
 * 꼭짓점 색으로 "소켓은 어둡게, 유리는 뿌리 쪽이 살짝 어둡게" 칠해 두어, 조명 없이도 입체로 보입니다.
 * (전구가 수백 개라서 면 수를 아주 적게 만들었습니다: 한 개에 세모 약 70개)
 */
function createBulbGeometry(): THREE.BufferGeometry {
  const { length: L, radius: R, socket, socketRadius } = BULB_SHAPE;
  // [반지름, 높이] 옆모습. 높이 0 아래는 소켓, 위는 유리
  const outline: [number, number][] = [
    [0, -socket],
    [socketRadius, -socket],
    [socketRadius, 0],
    [R * 0.8, 0.004],
    [R, L * 0.35],
    [R * 0.72, L * 0.75],
    [0, L],
  ];
  const geometry = new THREE.LatheGeometry(
    outline.map(([r, y]) => new THREE.Vector2(r, y)),
    6,
  );
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    // 소켓: 전구 색의 10%만 남겨 어둡게 / 유리: 뿌리 78% → 끝 100%
    const shade = y <= 0.001 ? 0.1 : 0.78 + 0.22 * Math.min(1, (y / L) * 1.6);
    colors.set([shade, shade, shade], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** 전구마다의 자리·방향·크기(행렬)와 색 번호. 항상 같은 모습이 나오도록 정해진 규칙의 무작위 수를 씁니다 */
function layoutTreeBulbs(curve: THREE.CatmullRomCurve3): { matrices: THREE.Matrix4[]; colorIndex: number[] } {
  let seed = 2412;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const UP = new THREE.Vector3(0, 1, 0);
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const outward = new THREE.Vector3();
  const across = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const matrices: THREE.Matrix4[] = [];
  const colorIndex: number[] = [];
  let lastColor = -1;
  for (let i = 0; i < TREE_LIGHTS.bulbs; i++) {
    const u = (i + 0.5) / TREE_LIGHTS.bulbs; // 줄 길이 기준 위치 (0~1)
    curve.getPointAt(u, point);
    curve.getTangentAt(u, tangent);
    // outward: 트리 바깥 방향 / across: 전선과 바깥 방향 모두에 직각인 방향(대체로 위아래)
    outward.set(point.x, 0, point.z).normalize();
    across.crossVectors(tangent, outward).normalize();
    // 실제 전구 줄처럼 전구가 제각각 다른 쪽을 봅니다: 바깥·위·아래·줄 방향이 무작위로 섞입니다.
    // 바깥 성분은 항상 남겨서(0.45 이상) 전구가 잎 속으로 파고들지 않게 합니다
    direction
      .copy(outward)
      .multiplyScalar(0.45 + random() * 0.55)
      .addScaledVector(across, (random() - 0.5) * 1.7)
      .addScaledVector(tangent, (random() - 0.5) * 1.2)
      .normalize();
    quaternion.setFromUnitVectors(UP, direction);
    const size = 0.85 + random() * 0.3;
    scale.setScalar(size);
    // 소켓 바닥이 전선에 닿도록, 소켓 길이만큼 전구 방향으로 밀어 답니다
    point.addScaledVector(direction, BULB_SHAPE.socket * size);
    matrices.push(new THREE.Matrix4().compose(point, quaternion, scale));
    // 색: 무작위로 고르되 바로 앞 전구와 같은 색은 피합니다
    let pick = Math.floor(random() * TREE_BULB_COLORS.length);
    if (pick === lastColor) pick = (pick + 1) % TREE_BULB_COLORS.length;
    lastColor = pick;
    colorIndex.push(pick);
  }
  return { matrices, colorIndex };
}

/**
 * 전구마다 다른 0~1 숫자(반짝이는 박자와 시작 지점을 정하는 씨앗). 항상 같은 값이 나오도록 정해진 규칙의 무작위 수를 씁니다.
 * 💡 layoutTreeBulbs 의 난수와는 따로 돌립니다. 같은 난수열에서 더 뽑으면 이미 정해진 전구 자리·방향·색이 전부 바뀌기 때문입니다.
 */
function createBulbTwinkleSeeds(): Float32Array {
  let seed = 4127;
  const seeds = new Float32Array(TREE_LIGHTS.bulbs);
  for (let i = 0; i < seeds.length; i++) {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    seeds[i] = seed / 4294967296;
  }
  return seeds;
}

/** 전구 셰이더에 넘기는 값: 지금 시각, 밝기 배수의 가운데값과 흔들리는 폭 */
type BulbTwinkleUniforms = Record<"uTime" | "uCenter" | "uSwing", THREE.IUniform<number>>;

/** 소수점이 꼭 붙은 숫자 글자로 바꿔 셰이더에 끼워 넣습니다 (셰이더에서는 1 이 아니라 1.0 이라고 써야 합니다) */
const glslFloat = (value: number) => value.toFixed(3);

/**
 * 전구 재질: 기존과 같은 MeshBasicMaterial 에 "전구마다 다른 박자로 밝기를 곱하는 한 줄"만 셰이더에 끼워 넣습니다.
 *  - 계산은 전부 그래픽 카드가 합니다. CPU 는 매 장면 "지금 시각" 숫자만 넘기면 됩니다 (전구 420개를 돌며 색을 다시 칠하지 않음).
 *  - three.js 가 만들어 주는 vColor = (모양에 칠한 명암) × (전구별 색)에 밝기 배수를 곱하므로,
 *    알록달록 색·금빛 색·밤의 NIGHT_GLOW 배수는 그대로 두고 그 위에 반짝임만 얹힙니다.
 *  - 프래그먼트(색칠) 셰이더는 고치지 않아도 됩니다. 한 전구 안에서는 배수가 같아서 정점에서 곱해도 결과가 같습니다.
 */
function createBulbMaterial(): { material: THREE.MeshBasicMaterial; uniforms: BulbTwinkleUniforms } {
  const uniforms: BulbTwinkleUniforms = {
    uTime: { value: 0 },
    uCenter: { value: 1 },
    uSwing: { value: 0 },
  };
  // 조명과 상관없이 불 켜진 것처럼 밝게. vertexColors: 모양에 칠해 둔 명암(소켓·유리)을 전구 색에 곱합니다
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    // 같은 값 상자({ value })를 그대로 연결해 두므로, 아래 updateBulbTwinkle 에서 값을 바꾸면 셰이더에 바로 반영됩니다
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
  uniform float uTime;   // 지금 시각(초)
  uniform float uCenter; // 밝기 배수의 가운데값
  uniform float uSwing;  // 밝기 배수가 흔들리는 폭
  attribute float aSeed; // 전구마다 다른 0~1 숫자 (박자와 시작 지점이 전구마다 달라짐)`,
      )
      .replace(
        "#include <color_vertex>",
        /* glsl */ `#include <color_vertex>
  // 전구마다 다른 박자로 천천히 오르내리는 파동 (-1 ~ 1). TreeTwinkleLights 의 반짝임과 같은 식입니다
  float bulbWave = sin(uTime * (${glslFloat(BULB_TWINKLE.speedMin)} + aSeed * ${glslFloat(BULB_TWINKLE.speedRange)}) + aSeed * ${glslFloat(BULB_TWINKLE.phaseSpread)});
  vColor.rgb *= uCenter + uSwing * bulbWave;`,
      );
  };
  return { material, uniforms };
}

/** 매 장면마다 지금 시각과, 낮/밤에 맞는 반짝임 폭을 전구에 알려 줍니다 */
function updateBulbTwinkle(uniforms: BulbTwinkleUniforms, time: number, night: boolean) {
  const { center, swing } = night ? BULB_TWINKLE.night : BULB_TWINKLE.day;
  uniforms.uTime.value = time;
  uniforms.uCenter.value = center;
  uniforms.uSwing.value = swing;
}

/**
 * 트리 가지에 걸쳐 감아 올라가는 알록달록 꼬마전구 줄 (3단계). — 11.26 미팅(#21): 전구 줄은 30%에 달고 90%에 업그레이드
 * 밤에는 전구가 스스로 빛나서(빛 번짐) 트리와 오너먼트 둘레가 반짝입니다. (가짜 빛, 진짜 조명 없음)
 * 전구는 9단계 업그레이드 불빛처럼 제각각 다른 박자로 은은하게 밝아졌다 어두워집니다. (11.29 사용자 요청, BULB_TWINKLE)
 * warm: 9단계(전구 줄 업그레이드)가 되면 알록달록한 색이 사라지고, 같은 줄이 따뜻한 금빛으로 바뀝니다. (11.26 사용자 요청)
 */
/** 전구 줄이 금빛으로 바뀌는 단계와, 금빛이 아래에서 위로 번지는 데 걸리는 시간(초) */
const WARM_STAGE = 9;
const WARM_WAVE_SECONDS = 1.4;

function TreeLights({ warm }: { warm: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const night = useNight();
  // 모양은 처음 한 번만 만들어 둡니다 (useMemo: 다시 그릴 때마다 새로 만들지 않게 기억)
  const { wire, bulb, layout, material, twinkle } = useMemo(() => {
    const curve = createTreeLightCurve();
    const bulbGeometry = createBulbGeometry();
    // 전구 한 개마다 숫자 하나씩 (InstancedBufferAttribute: 모양 꼭짓점이 아니라 "전구 개수만큼" 한 개씩 가진 값)
    bulbGeometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(createBulbTwinkleSeeds(), 1));
    const bulbMaterial = createBulbMaterial();
    return {
      wire: new THREE.TubeGeometry(curve, 1100, TREE_LIGHTS.wire, 4, false),
      bulb: bulbGeometry,
      layout: layoutTreeBulbs(curve),
      material: bulbMaterial.material,
      twinkle: bulbMaterial.uniforms,
    };
  }, []);
  // 이 부품이 화면에서 사라질 때, 그래픽 카드에 올려 둔 모양·재질 데이터를 치웁니다
  useEffect(
    () => () => {
      wire.dispose();
      bulb.dispose();
      material.dispose();
    },
    [wire, bulb, material],
  );
  // 전구 반짝임: 매 장면 "지금 시각"만 넘기면, 전구마다 다른 박자의 계산은 그래픽 카드가 합니다
  useFrame(({ clock }) => updateBulbTwinkle(twinkle, clock.elapsedTime, night));
  // 전구 자리: 한 번만 넣으면 됩니다
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    layout.matrices.forEach((matrix, i) => m.setMatrixAt(i, matrix));
    m.instanceMatrix.needsUpdate = true;
  }, [layout]);
  // 전구 색: 낮/밤이 바뀌거나 업그레이드되면 색만 다시 칠합니다 (모양·자리는 그대로)
  // warmCount: 아래에서부터 몇 개까지를 금빛으로 칠할지 (전부면 전구 수, 하나도 아니면 0)
  const paint = useCallback(
    (warmCount: number) => {
      const m = mesh.current;
      if (!m) return;
      const color = new THREE.Color();
      layout.colorIndex.forEach((index, i) => {
        const bulbColor = i < warmCount ? WARM_BULB : TREE_BULB_COLORS[index];
        // 밤에는 색을 몇 배로 밝혀서 빛 번짐 효과가 불빛처럼 퍼뜨리게 합니다
        m.setColorAt(i, color.set(bulbColor).multiplyScalar(night ? NIGHT_GLOW : 1));
      });
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    },
    [layout, night],
  );
  // 금빛으로 바뀌는 물결의 시작 시각 (9단계에 방금 올라왔을 때만. 아니면 null)
  const reveal = useContext(RevealContext);
  const wasWarm = useRef(warm);
  const waveStart = useRef<number | null>(null);
  useLayoutEffect(() => {
    const turnedWarm = warm && !wasWarm.current;
    wasWarm.current = warm;
    if (turnedWarm && reveal && WARM_STAGE > reveal.from && WARM_STAGE <= reveal.to) {
      // 한꺼번에 바꾸지 않고, 아래에서 위로 금빛이 번져 올라가게 합니다 (아래 useFrame)
      waveStart.current = performance.now() / 1000;
      return;
    }
    waveStart.current = null;
    paint(warm ? TREE_LIGHTS.bulbs : 0);
    // reveal은 "방금 올라온 순간"에만 보면 되므로 바뀔 때마다 다시 칠하지 않습니다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paint, warm]);
  useFrame(() => {
    if (waveStart.current === null) return;
    const p = (performance.now() / 1000 - waveStart.current) / WARM_WAVE_SECONDS;
    paint(Math.min(1, p) * TREE_LIGHTS.bulbs);
    if (p >= 1) waveStart.current = null;
  });
  // 3단계에 새로 생길 때: 전구가 아래에서 위로 차례로 켜집니다
  // 게이지에서는 30%(전구 줄)를 눌러도, 금빛으로 바뀐 뒤 90%를 눌러도 깜빡입니다
  useInstancedReveal(mesh, {
    stage: 3,
    delayOf: (i) => (i / TREE_LIGHTS.bulbs) * 1.4,
    seconds: 0.2,
    blinkStages: warm ? [3, WARM_STAGE] : [3],
  });
  return (
    <group>
      {/* 전선 */}
      <mesh geometry={wire} frustumCulled={false}>
        <meshBasicMaterial color={WIRE_COLOR} />
      </mesh>
      {/* 꼬마전구 (소켓 포함). 재질은 위에서 만든 "반짝이는 전구 재질"을 그대로 씁니다 */}
      <instancedMesh ref={mesh} args={[bulb, material, TREE_LIGHTS.bulbs]} frustumCulled={false} />
    </group>
  );
}

// ───────── 전구 줄 업그레이드 (9단계): 트리 가득 따뜻한 꼬마 불빛 ─────────
// 11.26 사용자 요청: 90%에서는 알록달록한 줄이 사라지고(같은 줄이 금빛으로 바뀜) "트리 자체에서 빛이 나는 느낌"으로 확실히 업그레이드.
// 참고 사진처럼 가지마다 따뜻한 흰빛 꼬마 불빛이 수없이 켜진 모습입니다. 모두 가짜 빛입니다 (진짜 조명 없음).
//  1) 꼬마 불빛: 점(Points) 수백 개를 한 번에 그리고, 반짝임은 그래픽 카드(셰이더)가 계산
//  2) 트리 둘레의 빛 번짐: 밤에만, 은은한 그림 한 장
//  3) 트리 잎이 스스로 더 밝게 빛남: GiantTree.tsx의 LIT_TREE_GLOW

/** 꼬마 불빛 수 (휴대폰은 적게), 점 크기 */
const TWINKLE = { count: 1500, liteCount: 850, size: 0.62 };
/** 퍼즐 그림용 드문드문 불빛: 개수는 적게, 하나하나는 조금 크게 */
const SPARSE_TWINKLE = { count: 180, size: 1.0 };

/** 꼬마 불빛의 자리를 정합니다. 항상 같은 자리가 나오도록 정해진 규칙의 무작위 수를 씁니다 */
function buildTwinkleGeometry(count: number): THREE.BufferGeometry {
  let seed = 1225;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const maxRadius = treeSurfaceRadius(0.05);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  let n = 0;
  while (n < count) {
    const t = 0.05 + random() * 0.92;
    const surface = treeSurfaceRadius(t);
    // 트리는 아래가 넓으므로 아래쪽에 더 많이 달아야 고르게 보입니다 (좁은 위쪽은 덜 뽑음)
    if (random() > surface / maxRadius + 0.12) continue;
    const angle = random() * Math.PI * 2;
    // 가지 끝(겉)부터 조금 안쪽까지. 안쪽 불빛은 잎에 반쯤 가려져 깊이감이 생깁니다
    const r = surface * (0.72 + random() * 0.32) + 0.05;
    positions[n * 3] = Math.sin(angle) * r;
    positions[n * 3 + 1] = t * TREE_HEIGHT;
    positions[n * 3 + 2] = Math.cos(angle) * r;
    seeds[n] = random();
    n++;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  return geometry;
}

const TWINKLE_VERTEX = /* glsl */ `
  uniform float uTime;   // 지금 시각(초)
  uniform float uScale;  // 화면 높이에 맞춘 점 크기 배율
  uniform float uSize;   // 점 크기
  attribute float aSeed; // 불빛마다 다른 0~1 숫자 (반짝이는 박자와 크기를 다르게)
  varying float vGlow;
  void main() {
    // 불빛마다 다른 박자로 천천히 밝아졌다 어두워집니다 (55% ~ 100%)
    float twinkle = 0.775 + 0.225 * sin(uTime * (1.2 + aSeed * 2.4) + aSeed * 60.0);
    vGlow = twinkle;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.7 + 0.6 * fract(aSeed * 7.0)) * twinkle * uScale / -mv.z; // 멀수록 작게
  }
`;

const TWINKLE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;      // 불빛 색
  uniform float uIntensity; // 밝기 (밤에는 크게 → 빛 번짐 효과가 퍼뜨려 줌)
  uniform float uDay;       // 아침이면 1 (번짐 없이 또렷한 작은 점)
  varying float vGlow;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0; // 점 가운데에서의 거리 (0 ~ 1)
    if (d > 1.0) discard;
    // 밤: 가운데 밝은 심 + 부드럽게 번지는 빛 / 아침: 가운데 작은 점만
    float soft = pow(1.0 - d, 2.2);
    float core = smoothstep(0.38, 0.0, d);
    float alpha = mix(soft * 0.85 + core, smoothstep(0.62, 0.3, d), uDay);
    // 아침에는 초록 잎 위에서 잘 보이도록 노란빛을 진하게, 밤에는 심을 흰빛에 가깝게
    vec3 color = mix(mix(uColor, vec3(1.0, 0.97, 0.88), core * 0.7), vec3(1.0, 0.86, 0.36), uDay);
    gl_FragColor = vec4(color * uIntensity * vGlow, alpha * vGlow);
  }
`;

/** 매 장면마다 시간과 화면 크기를 꼬마 불빛에 알려 줍니다 */
function updateTwinkle(material: THREE.ShaderMaterial, time: number, scale: number, intensity: number) {
  material.uniforms.uIntensity.value = intensity;
  material.uniforms.uTime.value = time;
  material.uniforms.uScale.value = scale;
}

function TreeTwinkleLights({ sparse = false }: { sparse?: boolean }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const night = useNight();
  const size = sparse ? SPARSE_TWINKLE.size : TWINKLE.size;
  const geometry = useMemo(
    () =>
      buildTwinkleGeometry(
        sparse ? SPARSE_TWINKLE.count : window.matchMedia("(pointer: coarse)").matches ? TWINKLE.liteCount : TWINKLE.count,
      ),
    [sparse],
  );
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uScale: { value: 400 },
      uSize: { value: size },
      uColor: { value: new THREE.Color("#ffd27a") },
      uIntensity: { value: 1 },
      uDay: { value: 0 },
    }),
    [],
  );
  useFrame(({ clock, size, viewport }) => {
    // 점 크기는 "화면 세로 픽셀 수"에 비례해야 어느 기기에서나 같은 크기로 보입니다
    if (!material.current) return;
    // 게이지에서 90%를 누르면 꼬마 불빛이 잠깐 더 밝아졌다 돌아옵니다 (크기 대신 밝기로 깜빡임)
    const k = blinkScale(9);
    const intensity = (night ? 3.2 : 1.1) * (k === null ? 1 : 1 + (k - 1) * 3);
    updateTwinkle(material.current, clock.elapsedTime, (size.height * viewport.dpr) / 2, intensity);
  });
  return (
    <group>
      <points geometry={geometry} frustumCulled={false}>
        <shaderMaterial
          // 밤/아침이 바뀌면 재질을 새로 만듭니다 (섞는 방식이 달라서)
          key={night ? "night" : "day"}
          ref={material}
          vertexShader={TWINKLE_VERTEX}
          fragmentShader={TWINKLE_FRAGMENT}
          uniforms={uniforms}
          uniforms-uIntensity-value={night ? 3.2 : 1.1}
          uniforms-uDay-value={night ? 0 : 1}
          uniforms-uSize-value={night ? size : size * 0.62}
          transparent
          depthWrite={false}
          // 밤: 빛을 더해서 겹칠수록 밝게 / 아침: 밝은 배경에 묻히지 않게 색을 그대로 얹기
          blending={night ? THREE.AdditiveBlending : THREE.NormalBlending}
          toneMapped={false}
        />
      </points>
      {/* 트리 둘레로 은은하게 번지는 따뜻한 빛 (밤에만. 밝은 아침 하늘에서는 보이지 않아서 뺍니다) */}
      {night && (
        <sprite position={[0, TREE_HEIGHT * 0.45, 0]} scale={[TREE_HEIGHT * 0.95, TREE_HEIGHT * 1.25, 1]}>
          <spriteMaterial
            map={softDot()}
            color="#ffb860"
            transparent
            opacity={0.09}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
      )}
    </group>
  );
}

/**
 * 별 모양: 보석처럼 각지게 깎인 "북극성"(✦) 모양입니다. (11.26 사용자 요청: 더 세련되고 현대적인 별)
 * 위아래로 긴 끝 2개, 좌우 끝 2개, 그 사이 짧은 끝 4개 = 뾰족한 끝 8개.
 * 가운데가 앞뒤로 도톰하고 끝으로 갈수록 얇아져서, 면마다 빛을 다르게 받아 반짝입니다.
 */
function createStarGeometry(): THREE.BufferGeometry {
  /** 끝의 길이: 위·아래 / 좌·우 / 대각선 */
  const TIP = { vertical: 1.3, horizontal: 0.88, diagonal: 0.46 };
  /** 끝과 끝 사이 골짜기의 깊이 (작을수록 끝이 가늘고 날렵함) */
  const VALLEY = 0.17;
  /** 가운데의 앞뒤 두께 */
  const DEPTH = 0.26;

  // 테두리 점 16개: 끝(8개)과 골짜기(8개)가 번갈아 놓입니다. 맨 위 끝부터 시계 반대 방향
  const ring: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    const angle = Math.PI / 2 + (i / 16) * Math.PI * 2;
    let r = VALLEY;
    if (i % 2 === 0) {
      const tip = i / 2; // 0=위, 1=대각선, 2=왼쪽, 3=대각선, 4=아래 …
      r = tip % 2 === 1 ? TIP.diagonal : tip % 4 === 0 ? TIP.vertical : TIP.horizontal;
    }
    ring.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }
  // 가운데 꼭짓점(앞·뒤)과 테두리 점을 세모로 이어 면을 만듭니다
  const positions: number[] = [];
  for (let i = 0; i < 16; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % 16];
    positions.push(0, 0, DEPTH, ax, ay, 0, bx, by, 0); // 앞면
    positions.push(0, 0, -DEPTH, bx, by, 0, ax, ay, 0); // 뒷면
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  // 면마다 따로 빛을 받게(각진 느낌) 면 방향을 계산합니다
  geo.computeVertexNormals();
  return geo;
}

/** 십자 모양으로 뻗는 빛살 그림 (별이 반짝일 때의 ✦ 모양). 한 번만 만들어 둡니다. 퍼즐 그림의 작은 금별도 같이 씁니다 */
let sparkleTexture: THREE.CanvasTexture | null = null;
export function sparkle() {
  if (sparkleTexture) return sparkleTexture;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;
  // 가로·세로로 길쭉한 빛 두 줄을 겹쳐 십자 빛살을 만듭니다
  for (const [sx, sy] of [
    [1, 0.07],
    [0.07, 1],
  ]) {
    ctx.save();
    ctx.translate(c, c);
    ctx.scale(sx, sy);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.3, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, c, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  sparkleTexture = new THREE.CanvasTexture(canvas);
  return sparkleTexture;
}

/** 별 둘레에서 깜빡이는 작은 반짝임들의 자리 (별 기준 좌표)와 박자 */
const TWINKLES = [
  { x: -1.9, y: 1.1, size: 0.9, phase: 0.0 },
  { x: 1.8, y: 1.4, size: 1.1, phase: 1.7 },
  { x: -1.3, y: -1.0, size: 0.7, phase: 3.1 },
  { x: 1.5, y: -0.8, size: 0.8, phase: 4.4 },
  { x: 0.2, y: 2.3, size: 1.0, phase: 2.3 },
  { x: -2.4, y: 0.1, size: 0.6, phase: 5.2 },
  { x: 2.5, y: 0.3, size: 0.7, phase: 0.9 },
];
/** 별 색: 노란빛을 뺀 은은한 샴페인 금색 (몸통 / 스스로 내는 빛 / 빛살). 아침에는 밝은 하늘에 묻히지 않게 조금 더 짙은 금색(day~)을 씁니다 */
const STAR_COLORS = { body: "#f2d9a0", dayBody: "#d6a548", glow: "#ffdf9e", ray: "#fff6dc", dayRay: "#f0cf85" };

/**
 * 트리 꼭대기 별: 반짝반짝 빛납니다. (11.25 사용자 요청)
 * 모두 가짜 빛입니다(진짜 조명 없음).
 *  - 별 몸통: 스스로 빛나는 밝기가 숨 쉬듯 커졌다 작아짐 (밤에는 빛 번짐 효과가 받아서 환하게 퍼짐)
 *  - 큰 빛살(✦): 별의 끝과 같은 방향으로 뻗었다 줄어듦
 *  - 작은 반짝임들: 별 둘레에서 저마다 다른 박자로 깜빡임
 * 별 모양을 교체할 때는 이 함수만 바꾸면 됩니다.
 */
/**
 * 별 자리 (11.30 트리 꼭지를 뾰족하게 바꾸며 다시 정함)
 *  - 트리 꼭지에 금색 꽂이(받침)를 씌우고, 별의 아래 끝이 그 꽂이에 꽂힌 모습입니다. (예전에는 둥근 꼭지 위에 떠 있었음)
 *  - lift: 트리 꼭대기에서 별 가운데까지의 높이 (별 아래 끝 길이 1.3 × 크기 1.75 ≈ 2.3 이라서, 꽂이 위로 조금 꽂히게)
 *  - sleeve: 꽂이의 아래·위 높이(트리 꼭대기 기준)와 아래·위 반지름
 *  - drop: 100%가 된 순간 별이 이만큼 위에서 내려와 꽂이에 꽂힙니다 / dropSeconds: 걸리는 시간
 */
const STAR_MOUNT = { lift: 1.75, sleeve: { bottom: -0.55, top: 0.35, r0: 0.17, r1: 0.08 }, drop: 4, dropSeconds: 1.1 };

/** 내려와 꽂히는 움직임: 빨리 내려오다가 꽂히는 순간 살짝 튕기고 멈춥니다 (t: 0~1 → 남은 높이 비율 1~0) */
function dropOffset(t: number): number {
  if (t >= 1) return 0;
  const fall = 0.82; // 이 시점에 꽂힘
  if (t < fall) {
    const k = t / fall;
    return 1 - k * k; // 점점 빨라지며 떨어짐
  }
  const k = (t - fall) / (1 - fall);
  return -0.04 * Math.sin(k * Math.PI); // 꽂힌 뒤 살짝 눌렸다가 돌아옴
}

/** 트리 꼭지에 씌우는 금색 꽂이 (별을 받치는 받침) */
function StarSleeve() {
  const { bottom, top, r0, r1 } = STAR_MOUNT.sleeve;
  return (
    <PopIn stage={10} sparkle={0} position={[0, TREE_HEIGHT + (bottom + top) / 2, 0]}>
      <mesh>
        <cylinderGeometry args={[r1, r0, top - bottom, 12]} />
        <meshStandardMaterial color={STAR_COLORS.dayBody} emissive={STAR_COLORS.glow} emissiveIntensity={0.25} roughness={0.35} metalness={0.3} />
      </mesh>
    </PopIn>
  );
}

function StarShape() {
  const geometry = useMemo(() => createStarGeometry(), []);
  const night = useNight();
  const body = useRef<THREE.Mesh>(null);
  // 100%가 된 순간에만 위에서 내려와 꽂힙니다 (이미 100%인 마을에 들어왔을 때는 처음부터 꽂혀 있음)
  const falling = useReveal(10);
  const drop = useRef<THREE.Group>(null);
  const dropStart = useRef<number | null>(null);
  const landed = useRef(!falling);
  const rays = useRef<THREE.Sprite>(null);
  const twinkles = useRef<(THREE.Sprite | null)[]>([]);
  // 낮에는 밝은 하늘 위라서 빛을 "더하는" 방식이 잘 안 보입니다 → 낮은 보통 방식, 밤은 더하는 방식
  const blending = night ? THREE.AdditiveBlending : THREE.NormalBlending;

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (!landed.current && drop.current) {
      if (dropStart.current === null) dropStart.current = t;
      const p = (t - dropStart.current) / STAR_MOUNT.dropSeconds;
      drop.current.position.y = dropOffset(p) * STAR_MOUNT.drop;
      // 꽂히는 순간 반짝임을 터뜨립니다
      if (p >= 0.82) {
        landed.current = true;
        drop.current.position.y = 0;
        emitSparkle(new THREE.Vector3(0, TREE_HEIGHT + STAR_MOUNT.sleeve.top, 0), 1.6);
      }
    }
    // 숨 쉬듯 천천히 + 가끔 빠르게 반짝 (두 박자를 섞어 기계적이지 않게)
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    const flick = Math.max(0, Math.sin(t * 5.3 + 1)) ** 6;
    const shine = 0.55 * pulse + 0.45 * flick; // 0~1

    if (body.current) {
      const material = body.current.material as THREE.MeshStandardMaterial;
      // 밤에도 깎인 면이 구분되도록 스스로 내는 빛은 너무 세지 않게 둡니다
      material.emissiveIntensity = (night ? 0.9 : 0.25) + shine * (night ? 1.0 : 0.3);
      // 꽂이를 축으로 좌우로 천천히 돌아 여러 각도에서 반짝여 보입니다 (꽂혀 있으니 위아래로는 움직이지 않음)
      body.current.rotation.y = Math.sin(t * 0.5) * 0.45;
    }
    if (rays.current) {
      // 빛살은 돌지 않고 별의 위아래·좌우 끝과 같은 방향으로 가늘게 뻗었다 줄어듭니다
      rays.current.scale.setScalar(5 + shine * 3);
      rays.current.material.opacity = (night ? 0.4 : 0.5) + shine * 0.35;
    }
    twinkles.current.forEach((sprite, i) => {
      if (!sprite) return;
      const { size, phase } = TWINKLES[i];
      // 대부분은 꺼져 있다가 잠깐씩 반짝 켜집니다
      const on = Math.max(0, Math.sin(t * 2.6 + phase)) ** 4;
      sprite.scale.setScalar(size * (0.3 + on));
      sprite.material.opacity = on;
      sprite.material.rotation = phase + t * 0.5;
    });
  });

  return (
    // PopIn: 게이지에서 100%를 누르면 별이 깜빡입니다 (새로 생길 때는 톡 나타남)
    <PopIn stage={10} sparkle={2.2} position={[0, TREE_HEIGHT + STAR_MOUNT.lift, 0]}>
      <group ref={drop} position={[0, falling ? STAR_MOUNT.drop : 0, 0]}>
        {/* 큰 십자 빛살 */}
        <sprite ref={rays} scale={5}>
          <spriteMaterial map={sparkle()} color={night ? STAR_COLORS.ray : STAR_COLORS.dayRay} transparent opacity={0.7} blending={blending} depthWrite={false} toneMapped={false} />
        </sprite>
        {/* 별 몸통 */}
        <mesh ref={body} geometry={geometry} scale={1.75}>
          {/* flatShading: 면과 면 사이를 부드럽게 잇지 않고 각지게 → 깎인 보석 느낌 */}
          <meshStandardMaterial color={night ? STAR_COLORS.body : STAR_COLORS.dayBody} emissive={STAR_COLORS.glow} emissiveIntensity={0.6} roughness={0.3} metalness={0.15} flatShading />
        </mesh>
        {/* 둘레의 작은 반짝임들 */}
        {TWINKLES.map((tw, i) => (
          <sprite
            key={i}
            ref={(el) => {
              twinkles.current[i] = el;
            }}
            position={[tw.x, tw.y, 0.4]}
            scale={tw.size}
          >
            <spriteMaterial map={sparkle()} color={night ? STAR_COLORS.ray : STAR_COLORS.dayRay} transparent opacity={0} blending={blending} depthWrite={false} toneMapped={false} />
          </sprite>
        ))}
      </group>
    </PopIn>
  );
}

/** 트리 꼭대기의 큰 별과 폭죽 (10단계) */
function StarAndFireworks({ dimFireworks, shells, hideStar }: { dimFireworks: boolean; shells?: readonly FireworkShell[]; hideStar: boolean }) {
  return (
    <group>
      {!hideStar && <StarSleeve />}
      {!hideStar && <StarShape />}
      {/* 폭죽: 트리 뒤쪽 하늘 5곳에서 번갈아 터집니다 (모두 한 덩어리로 그림) */}
      <VfxFireworks dim={dimFireworks} shells={shells} />
    </group>
  );
}

// ───────── 트리 아래 선물 ─────────

/** 단계별 선물 모델(KayKit)과 모델 높이. 쌓는 선물(4·7·10단계)은 아래 선물보다 작은 모델을 골랐습니다. */
const GIFT_BY_LEVEL: { model: string; height: number }[] = [
  { model: "present_A_red", height: 0.66 }, // 1
  { model: "present_B_blue", height: 1.06 }, // 2
  { model: "present_D_green", height: 1.06 }, // 3
  { model: "present_C_yellow", height: 0.46 }, // 4 (3번 위에 쌓음)
  { model: "present_A_green", height: 0.66 }, // 5
  { model: "present_C_white", height: 0.46 }, // 6
  { model: "present_sphere_A_red", height: 0.44 }, // 7 (6번 위에 쌓음)
  { model: "present_B_red", height: 1.06 }, // 8
  { model: "present_E_red", height: 0.46 }, // 9
  { model: "present_sphere_B_green", height: 0.57 }, // 10 (9번 위에 쌓음)
];
/** 바닥 선물이 놓이는 자리 (트리 둘레와 가로등 사이, 광장 오른쪽 앞부터). 반지름은 번갈아 달리해 자연스럽게 */
const GIFT_FLOOR_SPOTS: { angle: number; radius: number }[] = [
  { angle: 0.55, radius: 6.0 },
  { angle: 0.95, radius: 6.4 },
  { angle: 1.35, radius: 5.9 },
  { angle: 1.75, radius: 6.3 },
  { angle: 2.15, radius: 5.9 },
  { angle: 2.55, radius: 6.3 },
  { angle: 0.2, radius: 6.5 },
];
const GIFT_SCALE = 1.1;

function Gifts({ level }: { level: number }) {
  const placed = useMemo(() => {
    const list: { x: number; y: number; z: number; rot: number; model: string; height: number }[] = [];
    let floorIndex = 0;
    giftLayout(level).forEach((gift, i) => {
      const { model, height } = GIFT_BY_LEVEL[i % GIFT_BY_LEVEL.length];
      const prev = list[i - 1];
      if (gift.stacked && prev) {
        // 바로 앞 선물 위에 올림 (살짝 비틀어서 자연스럽게)
        list.push({ x: prev.x, z: prev.z, y: prev.y + prev.height * GIFT_SCALE, rot: prev.rot + 0.6, model, height });
      } else {
        const spot = GIFT_FLOOR_SPOTS[floorIndex % GIFT_FLOOR_SPOTS.length];
        floorIndex++;
        list.push({
          x: Math.sin(spot.angle) * spot.radius,
          z: Math.cos(spot.angle) * spot.radius,
          y: 0,
          rot: spot.angle * 2,
          model,
          height,
        });
      }
    });
    return list;
  }, [level]);

  return (
    <group>
      {placed.map((g, i) => (
        // i번째 선물은 (i + 1)단계에 생깁니다
        <PopIn key={i} stage={i + 1} delay={0.15} sparkleY={0.5} position={[g.x, g.y, g.z]} rotation={[0, g.rot, 0]}>
          <Kit pack="kaykit" name={g.model} scale={GIFT_SCALE} />
        </PopIn>
      ))}
    </group>
  );
}

// ───────── 선물 기차 (5단계) ─────────

/**
 * 50%(5단계) 선물 기차 — 12.3 사용자 요청: 원래 5단계였던 "집 장식"은 마을 밖 편지로 받는 개인 보상으로 옮기고,
 * 그 자리에 선물을 실은 기차를 넣었습니다. 트리 밑동 둘레의 동그란 선로를 따라 천천히 돕니다. (KayKit 기차 모델)
 *  - radius : 선로 반지름. 트리 둘레(약 4.8)와 바닥 선물(5.9부터) 사이를 지나도록 정했습니다
 *  - scale  : 기차 크기 배율 (모델 원래 크기는 폭 0.44 · 길이 0.86)
 *  - speed  : 도는 빠르기(초당 라디안). 0.2면 한 바퀴에 약 31초
 *  - cars   : 맨 앞 기관차부터 각 칸의 모델 이름과 "앞 칸에서 뒤로 떨어진 각도"(라디안)
 */
const TRAIN = {
  radius: 5.25,
  scale: 1.5,
  speed: 0.2,
  cars: [
    { name: "train_locomotive", lag: 0 },
    { name: "train_tender_presents_A", lag: 0.235 },
    { name: "train_tender_presents_A", lag: 0.435 },
  ],
} as const;
/** 선로: 레일 두 줄 사이 간격의 절반, 레일 굵기, 침목 개수와 크기(폭·높이·두께) */
const TRACK = { half: 0.22, tube: 0.035, sleepers: 72, sleeper: [0.66, 0.04, 0.12] as const };
/**
 * 선로를 까는 높이 = 광장 돌바닥(PlazaFloor, 높이 0.04) 바로 위.
 * 💡 12.3 떨림 수정: 예전에는 침목 윗면(0.04)이 돌바닥과 "정확히 같은 높이"였습니다.
 *    두 면이 같은 높이에 겹치면 그래픽 카드가 어느 쪽을 앞에 그릴지 장면마다 헷갈려,
 *    카메라가 움직일 때(= 캐릭터가 걸을 때) 침목·돌바닥 무늬가 지글지글 떨려 보입니다 (z-fighting).
 *    → 선로 전체를 돌바닥보다 살짝(0.02) 띄워 겹치지 않게 합니다. 눈으로는 차이가 보이지 않는 높이입니다.
 */
const TRACK_BASE = 0.06;
/** 기차 바퀴가 놓이는 높이 (침목 윗면) */
const TRAIN_Y = TRACK_BASE + TRACK.sleeper[1];
/**
 * 기차 칸에 붙이는 표시: "달빛 그림자를 만들지 않음" (ShadowFlags.tsx가 보고 건너뜀)
 * 💡 12.3: 밤의 달빛 그림자는 성능 때문에 "물체가 늘거나 줄 때만" 한 번 그려 두고 계속 씁니다.
 *    그래서 움직이는 기차가 그림자를 만들면, 처음 그린 자리에 기차 그림자가 멈춘 채 남아 있었습니다.
 *    캐릭터처럼 움직이는 것은 그림자를 만들지 않게 해서, 그림자를 매 장면 다시 그리는 부담도 막습니다.
 */
const TRAIN_NO_SHADOW = { noShadowCast: true } as const;
/** 기차가 출발하는 각도 (광장 오른쪽 앞, 카메라에서 잘 보이는 쪽) */
const TRAIN_START_ANGLE = 0.9;

/** 각도 a 지점에서 원을 따라 앞으로 갈 때 바라보는 방향 (모델 앞이 +z). 산타 썰매와 같은 계산 */
function headingAt(angle: number) {
  return Math.atan2(Math.cos(angle), -Math.sin(angle));
}

/**
 * 레일 고리의 둘레를 몇 칸으로 나눌지 (12.3 가볍게: 160 → 96)
 * 💡 반지름 5.25 원을 96칸으로 나누면 한 칸이 3.75°라, 곧은 조각과 진짜 원의 차이가 0.003 정도로 눈에 보이지 않습니다.
 *    레일 두 줄의 삼각형이 3,840개 → 2,304개로 줄어듭니다
 */
const RAIL_SEGMENTS = 96;

/**
 * 레일 두 줄을 "모양 하나"로 합쳐 만듭니다. (12.3 가볍게: 그리기 명령 2번 → 1번)
 * 💡 같은 색·같은 재질인 물체는 모양을 미리 합쳐 두면 그래픽 카드에 "그려라"를 한 번만 부탁하면 됩니다
 */
function buildRailGeometry() {
  const rails = [-TRACK.half, TRACK.half].map((offset) => {
    const torus = new THREE.TorusGeometry(TRAIN.radius + offset, TRACK.tube, 6, RAIL_SEGMENTS);
    // 고리를 바닥에 눕히고(x축으로 90° 회전) 침목 위로 올립니다
    torus.rotateX(Math.PI / 2);
    torus.translate(0, TRAIN_Y + TRACK.tube, 0);
    return torus;
  });
  const merged = mergeGeometries(rails)!;
  rails.forEach((g) => g.dispose());
  return merged;
}

/** 동그란 선로: 레일 두 줄(합친 모양 1개) + 침목 (침목은 한 번에 그립니다) */
function TrainTrack() {
  const sleepers = useRef<THREE.InstancedMesh>(null);
  const railGeometry = useMemo(() => buildRailGeometry(), []);
  // 선로가 사라질 때 합친 모양도 메모리에서 지웁니다
  useEffect(() => () => railGeometry.dispose(), [railGeometry]);
  useLayoutEffect(() => {
    const m = sleepers.current;
    if (!m) return;
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Matrix4();
    for (let i = 0; i < TRACK.sleepers; i++) {
      const a = (i / TRACK.sleepers) * Math.PI * 2;
      // 침목은 선로를 가로지르게(원의 바깥 방향으로 길게) 놓습니다
      rotation.makeRotationY(headingAt(a));
      matrix.makeTranslation(Math.sin(a) * TRAIN.radius, TRACK_BASE + TRACK.sleeper[1] / 2, Math.cos(a) * TRAIN.radius).multiply(rotation);
      m.setMatrixAt(i, matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <group>
      <instancedMesh ref={sleepers} args={[undefined, undefined, TRACK.sleepers]} frustumCulled={false}>
        <boxGeometry args={TRACK.sleeper} />
        <meshStandardMaterial color="#6b4a33" roughness={0.9} />
      </instancedMesh>
      {/* 레일: 바닥에 눕힌 가는 고리 두 줄 (한 번에 그림) */}
      <mesh geometry={railGeometry}>
        <meshStandardMaterial color="#8d9097" metalness={0.6} roughness={0.35} />
      </mesh>
    </group>
  );
}

function PresentTrain() {
  const cars = useRef<(THREE.Group | null)[]>([]);
  const angle = useRef(TRAIN_START_ANGLE);
  // 처음 그릴 때의 자리 (움직이기 전에도 제자리에 서 있도록)
  const placeCar = (g: THREE.Group, a: number) => {
    g.position.set(Math.sin(a) * TRAIN.radius, TRAIN_Y, Math.cos(a) * TRAIN.radius);
    g.rotation.y = headingAt(a);
  };
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    if (dt <= 0) return; // 멈춘 장면(시간이 흐르지 않음)에서는 계산하지 않습니다
    angle.current += dt * TRAIN.speed;
    TRAIN.cars.forEach((car, i) => {
      const g = cars.current[i];
      if (g) placeCar(g, angle.current - car.lag);
    });
  });
  return (
    <group>
      <PopIn stage={5} sparkle={0}>
        <TrainTrack />
      </PopIn>
      {TRAIN.cars.map((car, i) => (
        <group
          key={i}
          userData={TRAIN_NO_SHADOW}
          ref={(g) => {
            cars.current[i] = g;
            if (g) placeCar(g, angle.current - car.lag);
          }}
        >
          {/* 칸마다 앞에서부터 차례로 톡 나타납니다 */}
          <PopIn stage={5} delay={0.3 + i * 0.2} sparkleY={0.6}>
            <Kit pack="kaykit" name={car.name} scale={TRAIN.scale} />
          </PopIn>
        </group>
      ))}
    </group>
  );
}

// ───────── 전체 ─────────

interface DecorationsProps {
  /** 장식 단계 (0~10). 0이면 아무것도 그리지 않음 */
  level: number;
  /** 집 자리 (집 장식용). 💡 12.3: 집 장식을 진행률에서 뺐기 때문에 지금은 쓰지 않습니다. 마을 밖 편지로 집을 꾸미는 기능에서 다시 씁니다 */
  slots: HouseSlot[];
  /** 대왕 트리에 달린 장식 (lib/decor/treeOrnaments.ts 가 마을 단계와 주민이 바꾼 디자인으로 만든 목록) */
  ornaments: readonly TreeOrnament[];
  /** 장식을 눌렀을 때 (자리 번호). 없으면 누르기를 받지 않습니다 */
  onOrnamentPick?: (slot: number) => void;
  /** true면 광장의 루돌프 썰매가 날아올라 트리 둘레를 돕니다 (12.25 연출, F018) */
  santaFlying?: boolean;
  /** true면 12.25 연출 기간입니다: 글자 폭죽이 잘 보이도록 일반 폭죽을 조금 어둡게 합니다 */
  christmas?: boolean;
  /** 폭죽 쏘는 자리를 바꿀 때만 줍니다 (퍼즐 그림 촬영용). 안 주면 마을 그대로 */
  fireworkShells?: readonly FireworkShell[];
  /** 퍼즐 그림 촬영용: 별·루돌프 썰매·트리 장식(전구 포함)을 빼고 찍을 때만 true. 안 주면 마을 그대로 */
  hideStar?: boolean;
  hideTreeDecor?: boolean;
  /** 퍼즐 그림 촬영용: 오너먼트·전구 줄을 빼고 꼬마 불빛만 드문드문 달 때 true (장식 없이 불빛만 흩어진 트리) */
  sparseTreeLights?: boolean;
  hideSantaRudolph?: boolean;
}

export function Decorations({ level, ornaments, onOrnamentPick, santaFlying = false, christmas = false, fireworkShells, hideStar = false, hideSantaRudolph = false, hideTreeDecor = false, sparseTreeLights = false }: DecorationsProps) {
  const keys = new Set(visibleStages(level).map((s) => s.key));
  // 단계가 올라간 순간을 기억합니다: 그 구간에 새로 생긴 장식만 등장 연출을 합니다 (reveal.tsx)
  // 💡 화면을 그리는 도중에 "이전 값과 달라졌는지" 비교해 상태를 맞추는 방법입니다 (React가 권하는 방식)
  const [seenLevel, setSeenLevel] = useState(level);
  const [reveal, setReveal] = useState<Reveal>(null);
  if (level !== seenLevel) {
    setSeenLevel(level);
    setReveal(level > seenLevel ? { from: seenLevel, to: level } : null);
  }
  // 연출이 끝날 만큼 지나면 기억을 지웁니다 (나중에 새 주민이 들어와 집 장식이 다시 그려질 때 또 연출되지 않게)
  useEffect(() => {
    if (!reveal) return;
    const timer = setTimeout(() => setReveal(null), 5000);
    return () => clearTimeout(timer);
  }, [reveal]);
  const night = useNight();
  // 트리 장식은 재질 하나를 같이 쓰므로, 밤이 되면 그 재질의 빛나는 정도만 한 번 바꿉니다 (진짜 조명 없이 자기 색으로 빛남)
  useEffect(() => {
    upgradedMaterial().emissiveIntensity = night ? ORNAMENT_NIGHT.self : 0;
  }, [night]);
  if (level <= 0) return null;

  return (
    <RevealContext.Provider value={reveal}>
    <group>
      <RevealSparkles />
      {keys.has("string_lights") && <StringLights />}
      <AmbientProps />
      {!hideTreeDecor && !sparseTreeLights && <TreeOrnaments ornaments={ornaments} onPick={onOrnamentPick} />}
      {keys.has("present_train") && <PresentTrain />}
      {keys.has("santa_rudolph") && !hideSantaRudolph && <SantaRudolph flying={santaFlying} />}
      {keys.has("tree_lights") && !hideTreeDecor && !sparseTreeLights && <TreeLights warm={keys.has("tree_lights_upgrade")} />}
      {keys.has("tree_lights_upgrade") && !hideTreeDecor && <TreeTwinkleLights sparse={sparseTreeLights} />}
      {keys.has("star") && <StarAndFireworks dimFireworks={christmas} shells={fireworkShells} hideStar={hideStar} />}
      <Gifts level={level} />
    </group>
    </RevealContext.Provider>
  );
}
