# 3단계 "굴뚝 옆에서 손 흔드는 산타" 모델을 만드는 스크립트입니다. (12.4 사용자 선택 ③)
#
# 원본: BlendSwap "Low Poly Santa" by davidjames (CC BY 3.0, 만든 사람 표시 필요) — https://blendswap.com/blend/12323
#   원본 .blend 파일은 저장소에 넣지 않습니다 (사용자가 직접 내려받아 씀)
#
# 실행 방법 (터미널):
#   /Applications/Blender.app/Contents/MacOS/Blender -b --disable-autoexec 내려받은/SantaModel.blend --python scripts/blender/make_santa.py -- public/models/santa/santa.glb
#
# 하는 일
#  - 양팔을 벌린 자세(T자)에서 보는 쪽 오른팔은 위로 들어 손 흔들기, 왼팔은 아래로 내립니다 (어깨 둘레로 부드럽게 돌림)
#  - 그림을 2048 → 512px로 줄이고(웹용), 옛 Diffuse 재질을 glTF가 읽는 Principled 재질로 바꿉니다
#  - 카메라·조명·참고 사진은 빼고 산타만 GLB로 내보냅니다

import bpy, math
import sys
OUT_FILE = sys.argv[sys.argv.index("--") + 1]
o = bpy.data.objects["Cube_Cube.002"]
# 모양을 월드 좌표로 굳힘 (x축 90도 회전 적용)
bpy.context.view_layer.objects.active = o
o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
def smooth(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
# 팔 자세: 보는 쪽 오른팔(+x)은 위로 들어 손 흔들기, 왼팔(-x)은 아래로 내림
for v in o.data.vertices:
    x, y, z = v.co
    if not (0.45 < z < 1.15) or abs(x) < 0.7:
        continue
    side = 1 if x > 0 else -1
    w = smooth(0.72, 1.0, abs(x))
    ang = (math.radians(68) if side > 0 else math.radians(52)) * w
    px, pz = 0.75 * side, 0.84
    dx, dz = x - px, z - pz
    c, s = math.cos(ang), math.sin(ang)
    # xz 평면에서 어깨 둘레로 돌림 (+x 팔: 위로, -x 팔: 아래로)
    nx = px + dx * c - dz * s
    nz = pz + dx * s + dz * c
    v.co = (nx, y, nz)
o.data.update()
# 텍스처 줄이기 (2048 → 512, 웹용) + 옛 Diffuse 재질을 glTF가 읽는 Principled 재질로 바꿈
for m in o.data.materials:
    nt = m.node_tree
    img = next(n.image for n in nt.nodes if n.type == "TEX_IMAGE" and n.image)
    img.scale(512, 512)
    nt.nodes.clear()
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = img
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.8
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
# 다른 것(카메라·조명·참고 사진)은 빼고 산타만 내보냄
for ob in list(bpy.data.objects):
    if ob != o: bpy.data.objects.remove(ob)
bpy.ops.export_scene.gltf(filepath=OUT_FILE, export_format="GLB", use_selection=False, export_apply=True, export_yup=True, export_image_format="JPEG", export_jpeg_quality=88, export_cameras=False, export_lights=False)
