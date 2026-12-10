"use client";

// 광장의 KayKit 소품(선물 상자·눈사람·눈덩이·기차·썰매 짐)을 "한 번에" 그리는 묶음입니다. (12.10 성능)
//
// 💡 왜 필요한가요?
//    예전에는 소품을 하나씩 따로 그려서(Kit), 10단계 마을이면 광장 소품만으로 그리기 명령이 20번 넘게 나갔습니다.
//    KayKit 소품은 모두 "그림 한 장(holiday_bits_texture.png) + 같은 재질 설정"을 쓰므로,
//    모양이 달라도 BatchedMesh 하나에 담아 그리기 명령 1번으로 그릴 수 있습니다. 보이는 모습은 예전과 똑같습니다.
//
// 🧭 어떻게 움직임을 그대로 두나요? ("자리 표시" 방식)
//  - <BatchedKit>는 모델을 직접 그리지 않고, 보이지 않는 빈 그룹(자리 표시)만 장면에 둡니다.
//  - 톡 나타나기(PopIn)·깜빡임·기차 달리기·썰매 비행은 예전처럼 이 자리 표시를 움직이거나 키웁니다.
//  - 묶음은 그리기 "직전"(onBeforeRender)에 자리 표시들의 최종 위치를 읽어 자기 칸에 옮겨 적습니다.
//    three.js가 모든 물체의 위치 계산을 마친 뒤라서, 한 장면 늦게 따라가는 일이 없습니다.
//
// 🌙 그림자
//  - 묶음은 물체 하나라서, 그림자를 만들지 말아야 하는 소품(움직이는 기차)은 따로 묶음을 둡니다 (<KitBatch noShadowCast>).
//  - 밤 그림자는 "물체가 바뀔 때만" 다시 그립니다(ShadowFlags.tsx). 묶음 안에서 소품이 생기거나 움직이다 멈추면
//    userData.shadowVersion 숫자를 올려 ShadowFlags에 "다시 그려 주세요"라고 알립니다.

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ThreeElements } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { modelUrl } from "./Kit";

/** KayKit 소품의 기본 재질 이름. 이 재질을 쓰는 부품만 묶음에 넣고, 나머지(기관차 불빛 등)는 따로 그립니다 */
const BASE_MATERIAL = "holiday";
/** 재질을 빌려 올 모델 (늘 미리 받아 두는 선물 상자) */
const MATERIAL_SOURCE = "present_A_red";

/** 처음 만들 때의 칸 수. 모자라면 두 배씩 늘립니다 */
const START = { instances: 16, vertices: 8192, indices: 16384 };

/** 모델 하나를 "묶음에 넣을 모양"과 "따로 그릴 부품"으로 나눈 것 */
type SplitModel = {
  base: THREE.BufferGeometry | null;
  extras: { geometry: THREE.BufferGeometry; material: THREE.Material }[];
};

/** 모델(장면)마다 한 번만 나눕니다 */
const splitCache = new WeakMap<THREE.Object3D, SplitModel>();
function splitModel(scene: THREE.Object3D): SplitModel {
  const cached = splitCache.get(scene);
  if (cached) return cached;
  scene.updateMatrixWorld(true);
  const base: THREE.BufferGeometry[] = [];
  const extras: SplitModel["extras"] = [];
  scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    // 부품의 위치·회전을 모양에 미리 적용해 둡니다 (모델 기준 좌표)
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    const material = mesh.material as THREE.Material;
    if (material.name === BASE_MATERIAL) base.push(geometry);
    else extras.push({ geometry, material });
  });
  const result: SplitModel = {
    base: base.length === 0 ? null : base.length === 1 ? base[0] : mergeGeometries(base),
    extras,
  };
  splitCache.set(scene, result);
  return result;
}

/** 그리기 직전에 할 일을 끼워 넣을 수 있는 BatchedMesh */
class SyncedBatchedMesh extends THREE.BatchedMesh {
  beforeDraw: (frame: number) => void = () => {};
  override onBeforeRender(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    group: THREE.Group,
  ) {
    this.beforeDraw(renderer.info.render.frame);
    super.onBeforeRender(renderer, scene, camera, geometry, material, group);
  }
  override onBeforeShadow(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    shadowCamera: THREE.Camera,
    geometry: THREE.BufferGeometry,
    depthMaterial: THREE.Material,
    group: THREE.Group,
  ) {
    this.beforeDraw(renderer.info.render.frame);
    super.onBeforeShadow(renderer, scene, camera, shadowCamera, geometry, depthMaterial, group);
  }
}

/** 묶음 안 소품 하나: 자리 표시와 묶음 속 칸 번호, 마지막으로 적은 위치 */
type Entry = { anchor: THREE.Object3D; instance: number; last: THREE.Matrix4; shown: boolean };

const tmpMatrix = new THREE.Matrix4();
const inverseWorld = new THREE.Matrix4();

/** 자리 표시와 그 위 조상이 모두 보이는 상태인지 (조상이 숨겨지면 소품도 숨깁니다) */
function visibleInScene(object: THREE.Object3D): boolean {
  let o: THREE.Object3D | null = object;
  for (; o; o = o.parent) {
    if (!o.visible) return false;
    if (!o.parent) return o instanceof THREE.Scene;
  }
  return false;
}

/** 묶음 하나를 관리합니다 (모양 등록, 칸 늘리기, 위치 옮겨 적기) */
class KitBatchStore {
  readonly mesh: SyncedBatchedMesh;
  private geometryIds = new Map<THREE.BufferGeometry, number>();
  private entries = new Set<Entry>();
  private usedVertices = 0;
  private usedIndices = 0;
  private maxVertices = START.vertices;
  private maxIndices = START.indices;
  private maxInstances = START.instances;
  private lastFrame = -1;
  /** 지난 장면에 움직인 소품이 있었는지 (움직이다 멈추면 그림자를 다시 그리게 알립니다) */
  private moving = false;

  constructor(material: THREE.Material, noShadowCast: boolean) {
    const mesh = new SyncedBatchedMesh(START.instances, START.vertices, START.indices, material);
    // 소품이 움직이므로(기차·썰매) 묶음 전체 범위로는 판단하지 않고, 소품마다 화면 안인지 검사합니다
    mesh.frustumCulled = false;
    mesh.perObjectFrustumCulled = true;
    // 불투명이라 정렬 이득이 없습니다
    mesh.sortObjects = false;
    mesh.userData.shadowVersion = 0;
    if (noShadowCast) mesh.userData.noShadowCast = true;
    mesh.beforeDraw = (frame) => this.sync(frame);
    this.mesh = mesh;
  }

  /** 소품 하나를 넣고, 뺄 때 부를 함수를 돌려줍니다 */
  add(anchor: THREE.Object3D, geometry: THREE.BufferGeometry): () => void {
    const mesh = this.mesh;
    let geometryId = this.geometryIds.get(geometry);
    if (geometryId === undefined) {
      const vertices = geometry.getAttribute("position").count;
      const indices = geometry.index?.count ?? 0;
      // 칸이 모자라면 두 배씩 늘립니다 (처음 몇 번만 일어납니다)
      if (this.usedVertices + vertices > this.maxVertices || this.usedIndices + indices > this.maxIndices) {
        while (this.usedVertices + vertices > this.maxVertices) this.maxVertices *= 2;
        while (this.usedIndices + indices > this.maxIndices) this.maxIndices *= 2;
        mesh.setGeometrySize(this.maxVertices, this.maxIndices);
      }
      geometryId = mesh.addGeometry(geometry);
      this.geometryIds.set(geometry, geometryId);
      this.usedVertices += vertices;
      this.usedIndices += indices;
    }
    // 💡 지금 담긴 소품 수가 칸 수에 닿았을 때만 늘립니다 (뺀 소품의 칸은 three.js가 다시 씁니다)
    if (this.entries.size >= this.maxInstances) {
      this.maxInstances *= 2;
      mesh.setInstanceCount(this.maxInstances);
    }
    const instance = mesh.addInstance(geometryId);
    // 첫 장면에서 위치를 적기 전에는 숨겨 둡니다
    mesh.setVisibleAt(instance, false);
    const entry: Entry = { anchor, instance, last: new THREE.Matrix4().makeScale(0, 0, 0), shown: false };
    this.entries.add(entry);
    this.bumpShadow();
    return () => {
      this.entries.delete(entry);
      mesh.deleteInstance(instance);
      this.bumpShadow();
    };
  }

  /** 그리기 직전: 자리 표시들의 최종 위치를 묶음 칸에 옮겨 적습니다 (한 장면에 한 번만) */
  private sync(frame: number) {
    if (frame === this.lastFrame) return;
    this.lastFrame = frame;
    const mesh = this.mesh;
    // 묶음이 놓인 자리 기준으로 바꿔 적습니다 (보통은 원점이라 그대로)
    inverseWorld.copy(mesh.matrixWorld).invert();
    let changed = false;
    for (const e of this.entries) {
      const shown = visibleInScene(e.anchor);
      if (shown !== e.shown) {
        e.shown = shown;
        mesh.setVisibleAt(e.instance, shown);
        changed = true;
      }
      if (!shown) continue;
      tmpMatrix.multiplyMatrices(inverseWorld, e.anchor.matrixWorld);
      if (tmpMatrix.equals(e.last)) continue;
      e.last.copy(tmpMatrix);
      mesh.setMatrixAt(e.instance, tmpMatrix);
      changed = true;
    }
    // 움직이던 소품이 멈춘 장면에서 그림자를 한 번 다시 그리게 알립니다 (나타나기 연출이 끝난 크기로 그림자가 생기게)
    if (this.moving && !changed) this.bumpShadow();
    this.moving = changed;
  }

  private bumpShadow() {
    this.mesh.userData.shadowVersion = (this.mesh.userData.shadowVersion as number) + 1;
  }
}

const KitBatchContext = createContext<KitBatchStore | null>(null);

/** 정리(dispose)를 미뤄 둔 묶음 (개발 모드가 붙였다 뗐다 다시 붙일 때 망가진 묶음을 쓰지 않게. TreeOrnaments와 같은 방법) */
const pendingDispose = new WeakMap<KitBatchStore, ReturnType<typeof setTimeout>>();

/**
 * 안쪽의 <BatchedKit>들을 한 번에 그리는 묶음입니다.
 * @param noShadowCast true면 이 묶음은 달빛 그림자를 만들지 않습니다 (움직이는 기차처럼 그림자가 멈춘 채 남으면 안 되는 소품용)
 */
export function KitBatch({ noShadowCast = false, children }: { noShadowCast?: boolean; children: ReactNode }) {
  const { scene } = useGLTF(modelUrl("kaykit", MATERIAL_SOURCE));
  const material = useMemo(() => {
    const found: THREE.Material[] = [];
    scene.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && (mesh.material as THREE.Material).name === BASE_MATERIAL) found.push(mesh.material as THREE.Material);
    });
    return found[0];
  }, [scene]);
  const [store] = useState(() => new KitBatchStore(material, noShadowCast));
  useEffect(() => {
    clearTimeout(pendingDispose.get(store));
    return () => {
      pendingDispose.set(
        store,
        setTimeout(() => store.mesh.dispose()),
      );
    };
  }, [store]);
  return (
    <KitBatchContext.Provider value={store}>
      <primitive object={store.mesh} />
      {children}
    </KitBatchContext.Provider>
  );
}

type BatchedKitProps = Omit<ThreeElements["group"], "children"> & {
  /** KayKit 모델 이름 (확장자 제외). 예: "present_A_red" */
  name: string;
};

/**
 * 가장 가까운 <KitBatch> 묶음에 담겨 그려지는 KayKit 소품입니다. 쓰는 법은 <Kit pack="kaykit">과 같습니다.
 * 장면에는 보이지 않는 자리 표시만 두고, 모양은 묶음이 그립니다.
 * 묶음에 넣을 수 없는 부품(기관차 앞 불빛처럼 다른 재질)은 예전처럼 자리 표시 안에서 따로 그립니다.
 */
export function BatchedKit({ name, ...props }: BatchedKitProps) {
  const store = useContext(KitBatchContext);
  const { scene } = useGLTF(modelUrl("kaykit", name));
  const split = useMemo(() => splitModel(scene), [scene]);
  const anchor = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const a = anchor.current;
    if (!store || !a || !split.base) return;
    return store.add(a, split.base);
  }, [store, split]);
  if (!store) throw new Error("BatchedKit은 <KitBatch> 안에서만 쓸 수 있습니다");
  return (
    <group ref={anchor} {...props}>
      {split.extras.map((part, i) => (
        <mesh key={i} geometry={part.geometry} material={part.material} />
      ))}
    </group>
  );
}
