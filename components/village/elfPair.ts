// 집 업그레이드 3단계(편지 7통)의 "지붕 위 엘프 한 쌍"을 그리는 데 필요한 모양·재질입니다. (12.4)
// 12.4 사용자 피드백: 지붕 위 산타가 기괴함 → 주민 캐릭터와 같은 그림체로 직접 만든 엘프 둘이 처마에 걸터앉은 모습
//
// 💡 모델 파일(elf_pair.glb)은 scripts/blender/make_chibi.py --elf 가 만듭니다. 조각마다 꼬리표가 붙어 있습니다
//      color : 조각 색 "#rrggbb" (얼굴 그림 조각은 "#ffffff")
//      move  : "" 고정 / "leg" 다리 흔들기 / "wave" 손 흔들기
//      pivot : 움직일 때의 회전축 자리 [x, y, z]
// ⚡ 가볍게 그리는 방법 (주민 캐릭터 chibiModel.ts와 같은 방식)
//    - 조각을 모두 한 덩어리로 합치고 색은 점마다 칠해 둡니다(vertex color) → 엘프 한 쌍 = 모양 하나
//    - 모든 집의 엘프를 InstancedMesh 하나로 그립니다 → 집이 몇 채든 그리기 명령 1번
//    - 다리·손 흔들기는 그래픽 장치에서 시간 값 하나(uTime)로 계산합니다. 집마다 박자가 어긋나도록
//      집 자리로 시작 박자를 바꿉니다 (자바스크립트에서 집마다 계산하지 않음)

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MODEL_SKIN, VILLAGE_SKIN } from "./chibiModel";

/** 엘프 한 쌍 모델 파일 (12.4 사용자 선택 A: 빨간 모자·빨강 줄무늬 옷, 남자 엘프가 손을 흔듦) */
export const ELF_MODEL_URL = "/models/handmade/elf_pair.glb";

/** 움직임 종류 번호 (셰이더가 읽음) */
const MOVE = { "": 0, leg: 1, wave: 2 } as const;

/** 모델 → 한 덩어리 모양 + 얼굴 그림. 파일마다 한 번만 만듭니다 */
const cache = new WeakMap<THREE.Object3D, { geometry: THREE.BufferGeometry; map: THREE.Texture | null }>();

export function readElfPair(scene: THREE.Object3D) {
  const hit = cache.get(scene);
  if (hit) return hit;
  const list: THREE.BufferGeometry[] = [];
  let map: THREE.Texture | null = null;
  const tint = new THREE.Color();
  scene.updateMatrixWorld(true);
  scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const data = mesh.userData as { color?: string; move?: keyof typeof MOVE; pivot?: number[] };
    if (typeof data.color !== "string") return;
    map ??= (mesh.material as THREE.MeshStandardMaterial).map;
    const source = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    // 살(얼굴·손·다리·귀)은 마을의 밝은 낮 조명에서 하얗게 뜨지 않게 주민처럼 진하게 칠합니다
    tint.set(data.color);
    if (mesh.name.startsWith("Elf_HeadSkin") || data.color === MODEL_SKIN) tint.multiply(VILLAGE_SKIN);
    const count = source.attributes.position.count;
    const colors = new Float32Array(count * 3);
    const moves = new Float32Array(count * 4);
    const pivot = data.pivot ?? [0, 0, 0];
    const move = MOVE[data.move ?? ""] ?? 0;
    for (let i = 0; i < count; i++) {
      colors.set([tint.r, tint.g, tint.b], i * 3);
      moves.set([pivot[0], pivot[1], pivot[2], move], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setIndex(source.index);
    g.setAttribute("position", source.attributes.position);
    g.setAttribute("normal", source.attributes.normal);
    g.setAttribute("uv", source.attributes.uv);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.setAttribute("aMove", new THREE.BufferAttribute(moves, 4));
    list.push(g);
  });
  const result = { geometry: mergeGeometries(list, false) ?? new THREE.BufferGeometry(), map };
  cache.set(scene, result);
  return result;
}

// 셰이더 조각: 다리는 골반을 축으로 앞뒤로(달랑달랑), 흔드는 팔은 어깨를 축으로 좌우로 돌립니다
// - 다리마다 회전축 x 자리로 박자를 어긋나게 해서 두 다리가 엇갈려 흔들립니다
// - instanceMatrix[3]: 그 집 엘프의 자리 → 집마다 박자가 달라 모두가 똑같이 움직이지 않습니다
const MOVE_PARS = /* glsl */ `
attribute vec4 aMove;
uniform float uTime;
`;
const MOVE_NORMAL = /* glsl */ `
float elfBeat = uTime + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 1.3;
float elfLeg = aMove.w > 0.5 && aMove.w < 1.5 ? sin( elfBeat * 2.6 + aMove.x * 23.0 ) * 0.22 : 0.0;
// 손 흔들기 폭 ±0.32(약 18°): 모델에서 팔을 약 100°로 들어 두었으니 82°~118°. 125°를 넘으면 손이 머리 뒤로 숨습니다 (emotes.ts "안녕"과 같은 까닭)
float elfWave = aMove.w > 1.5 ? sin( elfBeat * 7.0 ) * 0.32 : 0.0;
mat3 elfTurn = mat3( cos( elfWave ), sin( elfWave ), 0.0, - sin( elfWave ), cos( elfWave ), 0.0, 0.0, 0.0, 1.0 )
  * mat3( 1.0, 0.0, 0.0, 0.0, cos( elfLeg ), sin( elfLeg ), 0.0, - sin( elfLeg ), cos( elfLeg ) );
objectNormal = elfTurn * objectNormal;
`;
const MOVE_POSITION = /* glsl */ `
transformed = elfTurn * ( transformed - aMove.xyz ) + aMove.xyz;
`;
// 밤에는 진짜 조명 대신 원래 색을 조금 스스로 밝힙니다 (주민 캐릭터와 같은 방식, chibiModel.ts의 GLOW)
const GLOW_PARS = /* glsl */ `
uniform float uGlow;
`;
const GLOW_EMISSIVE = /* glsl */ `
totalEmissiveRadiance += diffuseColor.rgb * vec3( 0.84, 0.9, 1.0 ) * uGlow;
`;

/** 엘프 재질과, 매 장면 바꿀 값(시간·밤 밝기) */
export function elfMaterial(map: THREE.Texture | null) {
  const uniforms = { uTime: { value: 0 }, uGlow: { value: 0 } };
  // DoubleSide: 머리카락은 속이 빈 껍데기라 안쪽 면도 그려야 뒤로 내려온 머리가 뚫려 보이지 않습니다
  const material = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uGlow = uniforms.uGlow;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + MOVE_PARS)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n" + MOVE_NORMAL)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + MOVE_POSITION);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + GLOW_PARS)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + GLOW_EMISSIVE);
  };
  material.customProgramCacheKey = () => "elf-pair";
  return { material, uniforms };
}

type ElfLook = ReturnType<typeof elfMaterial>;

/** 시간을 흘려 다리·손을 움직입니다 (매 장면) */
export function tickElves(look: ElfLook, delta: number) {
  look.uniforms.uTime.value += delta;
}

/** 밤에 스스로 밝히는 정도 (0 = 안 밝힘) */
export function setElfGlow(look: ElfLook, glow: number) {
  look.uniforms.uGlow.value = glow;
}
