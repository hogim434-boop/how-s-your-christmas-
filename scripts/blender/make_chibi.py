# Blender로 2.2등신 캐릭터(여자·남자) 기본 틀을 만드는 스크립트입니다. (Task 014, 11.28 사용자 도안)
#
# 실행 방법 (터미널):
#   /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/blender/make_chibi.py -- public/models/handmade
#   (미리보기 그림도 함께 뽑기)
#   /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/blender/make_chibi.py -- public/models/handmade --preview 미리보기_폴더
#
# 결과: chibi_girl.glb, chibi_boy.glb
#
# 만드는 방식
#  - 큰 머리 + 작은 몸의 2.2등신. 키는 약 0.92 (앱에서 원하는 크기로 키웁니다)
#  - 얼굴(눈·눈썹·볼터치·입)은 모양이 아니라 "그림"입니다. 이 스크립트가 코드로 그려서 머리 앞면에 입힙니다.
#  - 옷은 기본 옷(가디건 + 치마/반바지)입니다. 나중에 꾸미기에서 부위별로 갈아 끼울 수 있게
#    머리카락(Hair)·상의(Top)·하의(Bottom)를 따로따로 된 조각으로 만들었습니다.
#  - 뼈대(스킨)는 없습니다. 대신 팔·다리·머리를 "회전축이 어깨·골반·목에 있는 빈 상자(노드)" 아래에 넣어서,
#    앱에서 그 노드만 돌리면 걷는 동작을 만들 수 있습니다.
#      Chibi (전체)
#       ├─ Head (목이 회전축) : HeadSkin(얼굴 그림), Hair
#       ├─ Torso              : Neck, Top, Collar, 리본/넥타이, 단추, Bottom
#       ├─ ArmL / ArmR (어깨가 회전축) : 소매, 손
#       └─ LegL / LegR (골반이 회전축) : 다리, 양말, 신발 (남자는 반바지 자락 포함)
#  - 방향: 캐릭터는 Blender에서 -Y를 바라봅니다 (내보내면 앱에서 +Z, 지금 쓰는 캐릭터와 같은 방향)
#
# 숫자(색·크기·머리 길이)를 바꾸고 다시 실행하면 모양을 쉽게 다듬을 수 있습니다.

import math
import os
import sys
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

# ---- 옵션 읽기 ("--" 뒤에 오는 값들) ---------------------------------------
ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT_DIR = ARGS[0] if ARGS and not ARGS[0].startswith("--") else "."
PREVIEW_DIR = ARGS[ARGS.index("--preview") + 1] if "--preview" in ARGS else None
# --catalog 폴더: 옷 디자인 시안 그림만 뽑습니다
CATALOG_DIR = ARGS[ARGS.index("--catalog") + 1] if "--catalog" in ARGS else None
CATALOG = {
    "top": ["cardigan", "sweater", "puffer", "hoodie", "santa"],
    "bottom": ["skirt", "shorts", "pants"],
    "gloves": ["none", "mitten", "knit"],
    "scarf": ["none", "muffler"],
    "shoes": ["loafer", "boots", "sneaker"],
}
# 섞어 입힌 예시
COMBOS = [
    ("girl", dict(top="sweater", bottom="skirt", gloves="mitten", scarf="muffler", shoes="boots")),
    ("boy", dict(top="puffer", bottom="pants", gloves="knit", scarf="muffler", shoes="boots")),
    ("boy", dict(top="sweater", bottom="shorts", gloves="none", scarf="muffler", shoes="sneaker")),
    ("boy", dict(top="puffer", bottom="pants", gloves="none", scarf="muffler", shoes="boots")),
    ("girl", dict(top="santa", bottom="skirt", gloves="mitten", scarf="none", shoes="boots")),
    ("boy", dict(top="hoodie", bottom="pants", gloves="none", scarf="none", shoes="sneaker")),
]
# --thumbs 폴더: 꾸미기 창의 옷 카드에 쓰는 작은 그림(옷만, 투명 바탕)을 모양 × 색마다 뽑습니다
THUMB_DIR = ARGS[ARGS.index("--thumbs") + 1] if "--thumbs" in ARGS else None
# --kit 파일: 앱이 쓰는 묶음 파일(모든 옷 모양이 들어 있는 chibi.glb)을 만듭니다
KIT_PATH = ARGS[ARGS.index("--kit") + 1] if "--kit" in ARGS else None
# --colors 폴더: 색 시안 그림만 뽑습니다
COLOR_DIR = ARGS[ARGS.index("--colors") + 1] if "--colors" in ARGS else None
COLOR_COMBOS = [
    ("girl", dict(top="santa", top_color="green", bottom="skirt", bottom_color="cream", gloves="mitten", gloves_color="green", scarf="muffler", scarf_color="red", shoes="boots", shoes_color="black")),
    ("boy", dict(top="puffer", top_color="navy", bottom="pants", bottom_color="cream", gloves="knit", gloves_color="red", scarf="muffler", scarf_color="yellow", shoes="boots", shoes_color="brown")),
    ("girl", dict(top="sweater", top_color="purple", bottom="pants", bottom_color="black", gloves="none", scarf="muffler", scarf_color="pink", shoes="sneaker", shoes_color="yellow")),
    ("boy", dict(top="hoodie", top_color="yellow", bottom="shorts", bottom_color="brown", gloves="knit", gloves_color="sky", scarf="none", shoes="sneaker", shoes_color="sky")),
    ("girl", dict(top="cardigan", top_color="cream", bottom="skirt", bottom_color="red", gloves="mitten", gloves_color="pink", scarf="none", shoes="loafer", shoes_color="brown")),
    ("boy", dict(top="sweater", top_color="green", bottom="pants", bottom_color="navy", gloves="mitten", gloves_color="black", scarf="muffler", scarf_color="cream", shoes="loafer", shoes_color="black")),
]
# 얼굴 그림 종류: oval(까만 타원 눈, 11.28 사용자 확정) / anime(처음 안) / bead(구슬 눈) / soft(다듬은 애니메이션 눈)
FACE = ARGS[ARGS.index("--face") + 1] if "--face" in ARGS else "oval"

# ---- 몸 크기 (두 캐릭터 공통) ----------------------------------------------
HEAD_Z = 0.66  # 머리 중심 높이
RX, RY, RZ = 0.27, 0.245, 0.235  # 머리 반지름 (가로, 앞뒤, 세로): 옆으로 넓적한 머리
NECK_Z = 0.455  # 목 (머리 회전축)
SHOULDER = (0.118, 0.0, 0.425)  # 어깨 (팔 회전축)
HIP = (0.068, 0.0, 0.215)  # 골반 (다리 회전축)
ARM_SPREAD = math.radians(48)  # 팔을 옆으로 벌린 각도 (0 = 차렷)
TORSO_DEPTH = 0.78  # 몸통 앞뒤 두께 비율 (가로 대비)

# 상의(가디건) 옆모습 선: (반지름, 높이)를 아래에서 위로
TOP_PROFILE = [
    (0.146, 0.236),
    (0.157, 0.243),
    (0.157, 0.268),
    (0.150, 0.276),
    (0.147, 0.33),
    (0.134, 0.39),
    (0.112, 0.432),
    (0.075, 0.456),
    (0.045, 0.462),
]

# ---- 색 --------------------------------------------------------------------
SKIN = "#fde0cb"
PALETTE = {
    "girl": dict(
        hair="#8a5a3c", hair_dark="#5a3724", top="#f4b9c1", bottom="#2f3f6b",
        collar="#cfdaf2", accent="#2a3a66", sock="#fbfbfb", shoe="#25252b", button="#fff6e8",
        iris_dark="#4a2a1c", iris_light="#b98458",
    ),
    "boy": dict(
        hair="#4a3427", hair_dark="#2f2019", top="#a9c3e6", bottom="#2f3f6b",
        collar="#f4f6fb", accent="#2a3a66", sock="#fbfbfb", shoe="#25252b", button="#fff6e8",
        iris_dark="#33221a", iris_light="#8f6a4c",
    ),
}


def srgb(hex_color):
    """'#rrggbb' → 0~1 사이 숫자 3개 (화면에 보이는 색 그대로)"""
    h = hex_color.lstrip("#")
    return np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)])


def linear(hex_color):
    """화면 색 → Blender 재질이 쓰는 선형 색 (RGBA)"""
    c = srgb(hex_color)
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return (*lin, 1.0)


def make_material(name, hex_color=None, image=None, rough=0.85):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    if image is not None:
        tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = image
        mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = linear(hex_color)
    return mat


# ---- 모양 만들기 도구 --------------------------------------------------------
def add_ellipsoid(bm, center, radii, seg=24, rings=14, min_z=None):
    """찌그러뜨린 공. min_z를 주면 그 높이 아래는 평평하게 누릅니다 (신발 바닥)"""
    m = Matrix.Translation(center) @ Matrix.Diagonal((*radii, 1.0))
    verts = bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0, matrix=m)["verts"]
    if min_z is not None:
        for v in verts:
            v.co.z = max(v.co.z, min_z)
    return verts


def add_slab(bm, center, half, tilt=0.0, power=0.45):
    """모서리가 둥근 납작한 판 (목도리 자락). tilt = 좌우로 기울인 각도"""
    verts = bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1.0)["verts"]
    c, sn = math.cos(tilt), math.sin(tilt)
    for v in verts:
        # 공을 상자 쪽으로 부풀린 뒤(모서리만 둥글게 남음) 크기를 맞춥니다
        x, y, z = (math.copysign(abs(a) ** power, a) * h for a, h in zip(v.co, half))
        v.co = (center[0] + x * c + z * sn, center[1] + y, center[2] - x * sn + z * c)


def add_lathe(bm, profile, seg=24, cx=0.0, cy=0.0, sx=1.0, sy=1.0, mod=None, cap_bottom=True, cap_top=True):
    """옆모습 선(반지름, 높이)을 한 바퀴 돌려 만든 통. mod(각도, 줄 번호)로 반지름을 조금씩 바꿀 수 있습니다 (주름)"""
    rings = []
    for i, (r, z) in enumerate(profile):
        ring = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            m = mod(a, i) if mod else 1.0
            ring.append(bm.verts.new((cx + math.cos(a) * r * sx * m, cy + math.sin(a) * r * sy * m, z)))
        rings.append(ring)
    for lo, hi in zip(rings, rings[1:]):
        for k in range(seg):
            n = (k + 1) % seg
            bm.faces.new((lo[k], lo[n], hi[n], hi[k]))
    if cap_bottom:
        bm.faces.new(list(reversed(rings[0])))
    if cap_top:
        bm.faces.new(rings[-1])


def profile_radius(profile, z):
    """옆모습 선에서 높이 z일 때의 반지름"""
    for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
        if z0 <= z <= z1:
            return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return profile[-1][0]


def finish(name, bm, material, parent, local=False):
    """bmesh를 물체로 만들어 부모 노드 아래에 넣습니다. local이 아니면 지금 자리(전체 기준 좌표)를 그대로 지킵니다"""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    if not local:
        obj.matrix_parent_inverse = Matrix.Translation(-Vector(parent.location))
    return obj


def add_pivot(name, location, parent=None):
    """회전축 역할을 하는 빈 노드"""
    obj = bpy.data.objects.new(name, None)
    obj.location = location
    bpy.context.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def tri(x):
    """-1 ~ 1 사이를 오가는 톱니 물결 (머리카락 끝, 치마 주름)"""
    return 4 * abs(x - math.floor(x) - 0.5) - 1


# ---- 얼굴 그림 ---------------------------------------------------------------
FACE_SIZE = 512


def draw_face(kind, colors):
    """머리 앞면에 입힐 얼굴 그림(눈·눈썹·볼터치·입)을 그립니다. 좌표 단위는 머리 중심에서의 거리(모델과 같은 단위)"""
    n = FACE_SIZE
    xs = (np.arange(n) + 0.5) / n * 2 * RX - RX
    zs = (np.arange(n) + 0.5) / n * 2 * RZ - RZ
    X, Z = np.meshgrid(xs, zs)  # 0번째 줄이 그림의 맨 아래
    aa = 2 * RX / n * 1.2  # 가장자리를 부드럽게 하는 폭 (약 1픽셀)
    img = np.empty((n, n, 3))
    img[:] = srgb(SKIN)

    def sm(e0, e1, x):
        t = np.clip((x - e0) / (e1 - e0), 0, 1)
        return t * t * (3 - 2 * t)

    def ellipse(cx, cz, rx, rz):
        """타원 안쪽이면 1, 바깥이면 0 (가장자리는 부드럽게)"""
        d = (np.sqrt(((X - cx) / rx) ** 2 + ((Z - cz) / rz) ** 2) - 1) * min(rx, rz)
        return 1 - sm(-aa, aa, d)

    def stroke(points, width):
        """점들을 이은 선"""
        d = np.full_like(X, 1e9)
        for (ax, az), (bx, bz) in zip(points, points[1:]):
            vx, vz = bx - ax, bz - az
            if vx == 0 and vz == 0:
                continue  # 같은 점이 두 번 이어지면 건너뜁니다 (0으로 나누기 방지)
            t = np.clip(((X - ax) * vx + (Z - az) * vz) / (vx * vx + vz * vz), 0, 1)
            d = np.minimum(d, np.hypot(X - ax - t * vx, Z - az - t * vz))
        return 1 - sm(-aa, aa, d - width / 2)

    def put(color, mask):
        c = srgb(color) if isinstance(color, str) else color
        img[:] = img * (1 - mask[..., None]) + c * mask[..., None]

    girl = kind == "girl"
    line = "#2b1a14"

    def smile(cz, r, deg=45):
        """아래로 둥근 미소 선"""
        return [(r * math.cos(a), cz + r + r * math.sin(a)) for a in np.linspace(math.radians(270 - deg), math.radians(270 + deg), 12)]

    def cat_mouth(cz, r):
        """고양이 입(ω): 아래로 둥근 곡선 두 개"""
        pts = [(-r + r * math.cos(a), cz + r * math.sin(a)) for a in np.linspace(math.pi, 2 * math.pi, 12)]
        return pts + [(r + r * math.cos(a), cz + r * math.sin(a)) for a in np.linspace(math.pi, 2 * math.pi, 12)]

    if FACE == "anime":
        # 처음 만든 안: 테두리가 굵은 큰 애니메이션 눈
        ex, ez = 0.108, -0.032
        rx, rz = (0.052, 0.063) if girl else (0.046, 0.055)
        for sgn in (-1, 1):
            cx = sgn * ex
            blush = np.exp(-(((X - sgn * 0.168) / 0.046) ** 2 + ((Z + 0.108) / 0.022) ** 2))
            put("#f6a39d", blush * (0.6 if girl else 0.38))
            iris = ellipse(cx, ez, rx, rz)
            t = np.clip((Z - (ez - rz)) / (2 * rz), 0, 1)[..., None] ** 0.8
            put(srgb(colors["iris_light"]) * (1 - t) + srgb(colors["iris_dark"]) * t, iris)
            put(line, ellipse(cx, ez + 0.008, rx * 0.5, rz * 0.55) * 0.8)
            put("#e2ad7e", ellipse(cx, ez - rz * 0.55, rx * 0.55, rz * 0.24) * iris * 0.55)
            put(line, iris * (1 - ellipse(cx, ez, rx - 0.005, rz - 0.005)))
            arc = [
                (cx + sgn * rx * 1.12 * math.cos(a), ez + rz * 1.04 * math.sin(a))
                for a in np.linspace(math.radians(8), math.radians(172), 24)
            ]
            put(line, stroke(arc, 0.017 if girl else 0.013))
            if girl:
                ox, oz = arc[0]
                put(line, stroke([(ox, oz + 0.004), (ox + sgn * 0.022, oz + 0.02)], 0.009))
            put("#ffffff", ellipse(cx - 0.019, ez + 0.026, 0.015, 0.018))
            put("#ffffff", ellipse(cx + 0.02, ez - 0.03, 0.007, 0.008) * 0.9)
            bz = ez + rz + (0.04 if girl else 0.034)
            brow = [(cx + dx, bz + 0.008 * (1 - (dx / 0.032) ** 2)) for dx in np.linspace(-0.032, 0.032, 9)]
            put(colors["hair_dark"], stroke(brow, 0.006 if girl else 0.011))
        put("#6b3a2a", stroke(cat_mouth(-0.118, 0.015) if girl else smile(-0.128, 0.032), 0.0065))

    elif FACE == "oval":
        # A안: 세로로 긴 까만 타원 눈 + 반짝임 하나 (동물의 숲 주민, 플레이투게더 계열)
        ex, ez = 0.098, -0.058
        rx, rz = 0.027, 0.041
        for sgn in (-1, 1):
            cx = sgn * ex
            blush = np.exp(-((((X - sgn * 0.17) / 0.036) ** 2 + ((Z + 0.125) / 0.026) ** 2) ** 1.5))
            put("#f79c98", blush * (0.62 if girl else 0.4))
            put(line, ellipse(cx, ez, rx, rz))
            put("#5a3a2c", ellipse(cx, ez - rz * 0.45, rx * 0.62, rz * 0.34) * 0.55)  # 아래쪽 은은한 갈색 빛
            put("#ffffff", ellipse(cx - 0.009, ez + 0.017, 0.0095, 0.0115))
            if girl:
                # 속눈썹: 눈꼬리에서 바깥 위로 짧게
                put(line, stroke([(cx + sgn * rx * 0.75, ez + rz * 0.62), (cx + sgn * (rx + 0.017), ez + rz + 0.004)], 0.008))
            bz = ez + rz + (0.036 if girl else 0.03)
            brow = [(cx + dx, bz + 0.006 * (1 - (dx / 0.026) ** 2)) for dx in np.linspace(-0.026, 0.026, 9)]
            put(colors["hair_dark"], stroke(brow, 0.0055 if girl else 0.009))
        put("#7a4030", stroke(cat_mouth(-0.132, 0.012) if girl else smile(-0.142, 0.024), 0.006))

    elif FACE == "bead":
        # B안: 작고 동그란 구슬 눈 (젤다 꿈꾸는 섬 리메이크, 본디 계열): 눈을 낮고 넓게 두는 인형 얼굴
        ex, ez = 0.112, -0.075
        r = 0.021
        for sgn in (-1, 1):
            cx = sgn * ex
            blush = np.exp(-((((X - sgn * 0.172) / 0.034) ** 2 + ((Z + 0.128) / 0.024) ** 2) ** 1.5))
            put("#f79c98", blush * (0.6 if girl else 0.38))
            put("#241612", ellipse(cx, ez, r, r * 1.08))
            put("#ffffff", ellipse(cx - 0.007, ez + 0.008, 0.0062, 0.0068))
            if girl:
                put("#241612", stroke([(cx + sgn * r * 0.7, ez + r * 0.7), (cx + sgn * (r + 0.013), ez + r + 0.009)], 0.0065))
            else:
                bz = ez + r + 0.03
                put(colors["hair_dark"], stroke([(cx - 0.02, bz), (cx + 0.02, bz + sgn * -0.004)], 0.008))
        put("#7a4030", stroke(cat_mouth(-0.122, 0.01) if girl else smile(-0.13, 0.018), 0.0055))

    else:
        # C안: 다듬은 애니메이션 눈 (넨도로이드 인형, 포켓몬 BDSP 계열): 테두리 없이 부드러운 눈동자 + 가는 눈꺼풀 선
        ex, ez = 0.1, -0.048
        rx, rz = (0.04, 0.054) if girl else (0.037, 0.048)
        for sgn in (-1, 1):
            cx = sgn * ex
            blush = np.exp(-((((X - sgn * 0.172) / 0.04) ** 2 + ((Z + 0.125) / 0.022) ** 2) ** 1.3))
            put("#f79c98", blush * (0.6 if girl else 0.38))
            iris = ellipse(cx, ez, rx, rz)
            t = np.clip((Z - (ez - rz)) / (2 * rz), 0, 1)[..., None] ** 1.3
            put(srgb(colors["iris_light"]) * (1 - t) + srgb(line) * t, iris)
            pupil = np.exp(-(((X - cx) / (rx * 0.5)) ** 2 + ((Z - ez - 0.006) / (rz * 0.5)) ** 2) ** 2)
            put(line, pupil * iris * 0.75)
            # 가는 윗눈꺼풀 선: 눈동자 위를 살짝 덮습니다
            arc = [
                (cx + sgn * rx * 1.15 * math.cos(a), ez + rz * 0.18 + rz * 0.86 * math.sin(a))
                for a in np.linspace(math.radians(4), math.radians(170), 24)
            ]
            put(line, stroke(arc, 0.0105 if girl else 0.0085))
            if girl:
                ox, oz = arc[0]
                put(line, stroke([(ox, oz), (ox + sgn * 0.013, oz + 0.013)], 0.007))
            put("#ffffff", ellipse(cx - 0.014, ez + 0.02, 0.0105, 0.0125))
            put("#ffffff", ellipse(cx + 0.014, ez - 0.026, 0.005, 0.0055) * 0.85)
            bz = ez + rz + (0.04 if girl else 0.034)
            brow = [(cx + dx, bz + 0.006 * (1 - (dx / 0.028) ** 2)) for dx in np.linspace(-0.028, 0.028, 9)]
            put(colors["hair_dark"], stroke(brow, 0.0055 if girl else 0.009))
        put("#7a4030", stroke(cat_mouth(-0.128, 0.012) if girl else smile(-0.138, 0.024), 0.006))

    return np.clip(img, 0, 1)


# 얼굴 그림 한 장에 여자(왼쪽 절반)·남자(오른쪽 절반) 얼굴을 나란히 담습니다.
# 머리는 둥글어서 네모난 그림의 네 귀퉁이는 얼굴에 쓰이지 않습니다. 그 빈 귀퉁이에 "한 가지 색 칸"을 둡니다.
#  - 왼쪽 아래 칸(살색): 머리 뒤쪽·귀처럼 얼굴 그림이 필요 없는 살색 부분이 이 칸을 씁니다
#  - 왼쪽 위 칸(흰색): 옷·머리카락처럼 앱이 색을 따로 칠하는 조각이 이 칸을 씁니다 (흰색 × 칠한 색 = 칠한 색)
FACE_BLOCK = 64  # 색 칸 한 변(픽셀)
FACE_OFFSET = {"girl": 0.0, "boy": 0.5}  # 그림에서 그 얼굴이 시작하는 가로 자리 (0~1)
UV_SKIN = (FACE_BLOCK / 2 / (FACE_SIZE * 2), FACE_BLOCK / 2 / FACE_SIZE)
UV_WHITE = (FACE_BLOCK / 2 / (FACE_SIZE * 2), 1 - FACE_BLOCK / 2 / FACE_SIZE)


def make_face_atlas():
    n = FACE_SIZE
    atlas = np.concatenate([draw_face(kind, PALETTE[kind]) for kind in ("girl", "boy")], axis=1)
    atlas[:FACE_BLOCK, :FACE_BLOCK] = srgb(SKIN)  # 0번째 줄이 그림의 맨 아래
    atlas[n - FACE_BLOCK :, :FACE_BLOCK] = 1.0
    rgba = np.concatenate([atlas, np.ones((n, n * 2, 1))], axis=2).astype(np.float32)
    image = bpy.data.images.new("chibi_face", n * 2, n, alpha=False)
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw = os.path.join(tempfile.gettempdir(), "chibi_face.png")
    image.file_format = "PNG"
    image.save()
    return image


# ---- 부위별 모양 -------------------------------------------------------------
def build_head(parent, kind, face_image):
    """머리(얼굴 그림 포함)와 귀"""
    bm = bmesh.new()
    add_ellipsoid(bm, (0, 0, HEAD_Z), (RX, RY, RZ), seg=40, rings=20)
    for sgn in (-1, 1):
        add_ellipsoid(bm, (sgn * RX * 0.97, 0.015, HEAD_Z - 0.035), (0.028, 0.04, 0.05), seg=12, rings=8)
    # 얼굴 그림 붙이기: 앞을 보는 면만 그림에 맞추고, 나머지는 그림 구석의 살색 한 점을 씁니다
    uv = bm.loops.layers.uv.new("UVMap")
    for face in bm.faces:
        front = face.calc_center_median().y < -0.25 * RY
        for loop in face.loops:
            co = loop.vert.co
            if front:
                # 그림의 절반(여자는 왼쪽, 남자는 오른쪽)에 맞춥니다
                loop[uv].uv = (FACE_OFFSET[kind] + (0.5 + co.x / (2 * RX)) / 2, 0.5 + (co.z - HEAD_Z) / (2 * RZ))
            else:
                loop[uv].uv = UV_SKIN
    return finish("HeadSkin", bm, make_material("Face", image=face_image), parent)


# 머리 모양 목록 (시안). 앱에는 여자 wavy(가운데 가르마 긴 물결 머리)·남자 spiky(뾰족한 앞머리)가 들어 있습니다
# (11.30 사용자 확정, 사용자 손그림 기반. 그 전에는 여자 lob·남자 zigzag(11.29), 맨 처음은 여자 long·남자 bowl)
HAIR_STYLES = {
    "girl": ["twin", "bob", "long", "ponytail", "bun", "sleek", "lob", "curtain", "wavy", "straight", "seethrough",
             "wavy_bun", "wavy_bob", "wavy_long"],
    "boy": ["part", "bowl", "crop", "center", "zigzag", "spiky", "curly", "spiky_crop", "spiky_part", "spiky_curly", "sidepart", "midpart"],
}
# 꾸미기에서 고를 수 있는 머리 (12.2 사용자 결정). 맨 앞이 기본 머리이고, lib/character/parts.ts의 HAIR_SHAPES와 같아야 합니다
APP_HAIRS = {"girl": ["wavy", "wavy_bun", "wavy_bob"], "boy": ["spiky"]}
# 12.2 시안: 앱에 들어간 머리(여자 wavy·남자 spiky)를 조금씩 바꾼 변형. 이름 = "원래 머리_변형"
#  - wavy_bun : wavy 앞머리·정수리 볼륨 그대로 + 뒷머리를 올려 묶고 정수리에 똥머리
#  - wavy_bob : wavy 앞머리 그대로 + 턱선까지 오는 단발, 끝이 안으로 말림
#  - wavy_long: wavy 앞머리 그대로 + 물결을 편 긴 생머리
#  - spiky_crop : 뾰족한 앞머리를 위로 올려 짧게, 귀가 드러남
#  - spiky_part : 뾰족한 앞머리의 한쪽을 들어 올려 이마가 보이고, 정수리에 옆 가르마 선
#  - spiky_curly: spiky 실루엣 그대로 + 겉면만 뽀글뽀글
# 12.2 시안: 남자 curly(곱슬 뽀글 머리) — 머리 전체가 크고 둥근 덩어리 하나.
#  가는 가닥(시스루처럼)은 휴대폰에서 뭉개지므로, 껍데기 하나의 겉면을 울퉁불퉁하게 부풀려 "뽀글뽀글"을 표현합니다
CURLY_LUMPS = 9  # 머리 둘레를 한 바퀴 돌 때 뽀글 덩어리 개수
CURLY_DEPTH = 0.075  # 뽀글 덩어리가 튀어나오는 정도 (머리 크기 대비 비율)
# 11.30 사용자 손그림으로 만든 모양 (같은 날 확정, 앱에 들어감):
#  - 여자 wavy : 가운데 가르마로 이마가 양파 모양으로 드러나고, 풍성한 긴 머리가 물결치며 허리께까지 내려옴
#  - 남자 spiky: 길이가 제각각인 뾰족한 앞머리 가닥. 눈 위쪽 두 곳이 깊게 파여 이마가 보이고, 귀 앞으로 옆머리가 내려옴
# spiky 앞머리의 꺾이는 점: (세로줄 번호, 머리 중심에서 잰 높이). 세로줄 하나가 2.8125도이고 0번이 얼굴 정면입니다.
# 💡 꺾이는 점을 세로줄 번호로 적는 까닭: 뾰족한 끝이 정확히 점 위에 와야 끝이 뭉개지지 않습니다
SPIKY_BANG = [
    (-25, -0.04), (-23, -0.125), (-14, -0.01), (-12, -0.05), (-8, 0.078), (-3, -0.06), (-1, -0.02),
    (2, -0.066), (7, 0.053), (11, -0.03), (13, -0.005), (17, -0.075), (19, -0.04), (22, -0.105), (25, -0.04),
]
# 12.12 시안: 남자 sidepart(6:4 옆 가르마 머리, 웹 검색으로 정리한 한국 남자 가르마펌 특징을 옮긴 것)
#  1) 가르마는 가운데에서 손가락 한두 마디 옆(6:4)에 있고, 정수리 앞에서 뒤로 얕은 선이 납니다
#  2) 넓은 쪽 앞머리는 이마를 비스듬히 덮으며 반대쪽 관자놀이로 쓸려 내려가고, 끝은 둥글게 말립니다(C컬)
#  3) 좁은 쪽은 들어 올려 넘겨서, 가르마 바로 아래로 이마가 삼각형으로 드러납니다
#  4) 가르마 옆 뿌리만 살짝 띄운 볼륨 (세게 넣으면 옛날 머리처럼 보인다는 기사 내용대로 약하게)
#  5) 옆·뒷머리는 spiky처럼 짧게 귀를 돌아 목덜미로. 가는 가닥 없이 한 덩어리입니다
SIDEPART_COL = -7  # 가르마 자리 (세로줄 번호, - = 화면 왼쪽)
# 앞머리 끝선의 점들 (세로줄 번호, 머리 중심에서 잰 높이). 점 사이는 매끈한 곡선(캣멀롬)으로 잇습니다
SIDEPART_BANG = [
    (-29, -0.045), (-25, -0.04), (-20, 0.02), (-14, 0.1), (-7, 0.15), (-3, 0.115), (3, 0.055),
    (10, -0.005), (16, -0.048), (20, -0.068), (23, -0.058), (25, -0.042), (29, -0.045),
]
# 12.12 시안: 남자 midpart(5:5 가르마, 일체형). 네이버 이미지 검색 사진을 앞·옆·뒤로 나눠 보고 옮긴 것
#  앞: 정가운데 가르마에서 앞머리가 ㅅ자(커튼)로 갈라지고, 이마는 좁은 V자로 보입니다.
#      앞머리 끝은 눈썹 바깥 높이까지 내려와 바깥으로 C자로 말리고, 관자놀이·귀는 드러납니다
#  옆: 윗머리가 크고 둥글게 부풀고 앞머리가 이마 앞으로 살짝 나옵니다. 귀 위는 둥글게 비어 귀가 드러납니다
#  뒤: 뒤통수가 둥글게 부풀었다가 목덜미까지 머리를 따라 좁아집니다
#  (12.12 사용자 피드백: 처음에는 사진의 투블럭대로 윗머리 처마 + 짧은 아랫머리 두 겹이었는데, 일체형으로 바꿈.
#   앞머리도 처음보다 더 내려 눈썹을 살짝 덮게)
WAVY_END = 0.25  # wavy 뒷머리 끝 높이 (허리께)
# ---- 시스루 앞머리 (seethrough, 11.30 사용자 참고 그림 "기본컷 스트레이트컷"을 분석해 옮긴 것) ----
# 참고 그림에서 읽은 것
#  1) 가르마 점이 정수리 앞쪽, 가운데에서 살짝 왼쪽(화면 기준)에 있고 모든 가닥이 거기서 부채꼴로 퍼집니다
#  2) 가닥은 곧지 않고 휩니다: 위에서는 가파르게 내려오다 끝으로 갈수록 바깥으로 쓸려 나갑니다
#  3) 가닥마다 굵기·길이가 다르고 끝이 뾰족합니다. 가닥 사이로 이마가 보입니다 (이것이 "시스루")
#  4) 오른쪽으로 여섯 가닥이 촘촘히 쓸려 가고(귀 쪽으로 갈수록 조금씩 길어짐),
#     왼쪽은 가는 가닥 하나 + 귀 위까지 길게 쓸어 넘긴 굵은 옆머리 한 줄기입니다. 그래서 가르마 바로 아래가 가장 크게 트입니다
#  5) 옆머리는 귀 뒤로 넘어가 귀가 드러납니다
# 💡 한 장짜리 껍데기는 "방향마다 끝 높이 하나"만 정할 수 있어서 비스듬히 휘는 가닥과 그 사이 틈을 만들 수 없습니다.
#    그래서 이마를 연 껍데기 위에, 가닥을 하나씩 따로 만들어 얹습니다.
# 좌표는 "정면에서 본 그림" 기준입니다: x는 화면 오른쪽이 +, 높이는 머리 중심(HEAD_Z)에서 잰 값
SEE_PART = (-0.03, 0.235)  # 가르마 점
SEE_PART_PHI = math.radians(-5.625)  # 껍데기 이마선의 꼭대기가 오는 방향 (세로줄 2칸 왼쪽)
# (끝 x, 끝 높이, 가장 굵은 곳의 반너비, 휘는 모양 (가로 비율, 세로 비율), 뿌리 벌림)
#  - 뿌리 벌림 0   : 가르마 점에서 바로 시작 (이마선을 따라 귀로 넘어가는 양쪽 옆머리)
#  - 뿌리 벌림 0.5 : 가르마 점과 끝점의 중간쯤 위에서 시작 → 가닥들이 나란히 내려와, 사이 틈이 길쭉한 줄 모양이 됩니다
#    (참고 그림에서도 이마 위쪽에서 이미 가닥의 뿌리가 옆으로 벌어져 있습니다. 전부 한 점에서 시작하면
#     머리가 큰 캐릭터에서는 햇살처럼 퍼져서 앞머리로 보이지 않았습니다)
SEE_LOCKS = [
    (-0.268, 0.014, 0.030, (0.13, 0.80), 0.0),  # 왼쪽 귀 위로 쓸어 넘긴 굵은 옆머리 (귀 앞에서 거의 눕습니다)
    (-0.105, 0.012, 0.016, (0.25, 0.60), 0.5),  # 왼쪽 이마의 가는 가닥
    (-0.012, 0.016, 0.0185, (0.25, 0.60), 0.5),  # 가르마 바로 오른쪽의 짧은 가닥
    (0.050, 0.004, 0.015, (0.25, 0.60), 0.5),
    (0.092, 0.010, 0.0136, (0.25, 0.60), 0.5),
    (0.150, 0.004, 0.015, (0.25, 0.60), 0.5),
    (0.198, -0.002, 0.0125, (0.25, 0.60), 0.5),
    (0.262, 0.008, 0.022, (0.30, 0.72), 0.0),  # 오른쪽 귀 위로 넘어가는 옆머리 (껍데기 이마선을 덮습니다)
]


def see_hairline(phi):
    """seethrough 껍데기의 이마선 높이: 가르마 점에서 양쪽 귀 위로 커튼처럼 내려갑니다"""
    span = math.radians(80)
    side = span - SEE_PART_PHI if phi >= SEE_PART_PHI else span + SEE_PART_PHI
    t = min(1.0, abs(phi - SEE_PART_PHI) / side)
    return HEAD_Z + 0.03 + 0.12 * (1 - t) ** 1.7


def add_see_locks(bm, hx, hy, hz):
    """
    시스루 앞머리 가닥을 만듭니다.
    가닥 하나 = 가르마 점에서 끝점까지 휘어 가는 길(정면 그림 위의 곡선)을 따라 놓은, 가운데가 도톰한 띠.
    띠의 양쪽 가장자리는 피부(또는 껍데기) 속에 살짝 묻고 가운데만 솟게 해서, 어느 쪽에서 봐도 밑이 비어 보이지 않습니다.
    """
    centre = Vector((0, 0.01, HEAD_Z))  # 껍데기의 중심

    def on_shell(x, h, lift):
        """정면 그림의 (x, 높이)를 껍데기 앞면 위의 점으로 옮기고, 중심에서 lift배 만큼 밀어냅니다 (1 = 껍데기 표면)"""
        inside = max(1e-4, 1 - (x / hx) ** 2 - (h / hz) ** 2)
        surface = Vector((x, 0.01 - hy * math.sqrt(inside), HEAD_Z + h))
        return centre + (surface - centre) * lift

    steps, across = 16, (-1.0, -0.55, 0.0, 0.55, 1.0)
    for tip_x, tip_h, half, (bend_x, bend_h), spread in SEE_LOCKS:
        tip = Vector((tip_x, tip_h))
        # 뿌리: 가르마 점에서 끝점 쪽으로 spread만큼 옮긴 자리. 옆으로 갈수록 정수리 곡면을 따라 조금 낮아집니다
        root_x = SEE_PART[0] + spread * (tip_x - SEE_PART[0])
        root = Vector((root_x, SEE_PART[1] - 1.6 * (root_x - SEE_PART[0]) ** 2))
        grow = 0.72 if spread == 0 else 0.5  # 굵기가 다 차는 지점 (나란한 가닥은 일찍 굵어져 띠처럼 보이게)
        ctrl = Vector((root.x + bend_x * (tip.x - root.x), root.y + bend_h * (tip.y - root.y)))
        rings = []
        for i in range(steps + 1):
            s = i / steps
            point = (1 - s) ** 2 * root + 2 * s * (1 - s) * ctrl + s**2 * tip  # 휘는 길 위의 점
            along = (2 * (1 - s) * (ctrl - root) + 2 * s * (tip - ctrl)).normalized()  # 길의 방향
            sideways = Vector((-along.y, along.x))  # 길에 직각인 방향 (띠의 너비 방향)
            # 굵기: 부채살처럼 가르마에서 멀어질수록 넓어지다가, 마지막 4분의 1에서 뾰족하게 모입니다
            width = half * min(1.0, s / grow) * max(0.0, 1 - max(0.0, (s - 0.72) / 0.28) ** 2) ** 0.9
            # 가운데가 솟는 높이: 정수리 위에서는 살짝만(껍데기에 결처럼 보임), 이마로 내려오면서 도톰해집니다
            crest = 1.006 + 0.026 * smooth(0.15, 0.6, s)
            if width < 1e-6:
                # 양 끝(가르마 점·가닥 끝)은 점 하나로 모읍니다
                rings.append([bm.verts.new(on_shell(point.x, point.y, 0.99))])
                continue
            ring = []
            for u in across:
                p = point + sideways * (width * u)
                ring.append(bm.verts.new(on_shell(p.x, p.y, 0.93 + (crest - 0.93) * (1 - u * u))))
            rings.append(ring)
        # 💡 밑면까지 막아 "닫힌 덩어리"로 만듭니다. 열려 있으면 머리카락 두께 넣기(SOLIDIFY)가
        #    가닥 가장자리에도 테두리를 세워서, 가닥 끝에 네모난 조각이 튀어나옵니다
        for a, b in zip(rings, rings[1:]):
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                for j in range(len(b) - 1):
                    bm.faces.new((a[0], b[j + 1], b[j]))
                bm.faces.new((a[0], b[0], b[-1]))
            elif len(b) == 1:
                for j in range(len(a) - 1):
                    bm.faces.new((a[j], a[j + 1], b[0]))
                bm.faces.new((a[-1], a[0], b[0]))
            else:
                for j in range(len(across) - 1):
                    bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
                bm.faces.new((a[-1], a[0], b[0], b[-1]))


# 이번에 만들 머리 모양: --hair-girl 이름, --hair-boy 이름 으로 바꿀 수 있습니다
HAIR = {
    "girl": ARGS[ARGS.index("--hair-girl") + 1] if "--hair-girl" in ARGS else "wavy",
    "boy": ARGS[ARGS.index("--hair-boy") + 1] if "--hair-boy" in ARGS else "spiky",
}


def build_hair(parent, kind, material):
    """
    머리카락: 머리보다 조금 큰 껍데기를 정수리에서 아래로 내려 그립니다.
    방향(앞·옆·뒤)마다 "어디까지 내려오는지"만 다르게 줘서 앞머리·옆머리·뒷머리를 만들고,
    묶은 머리(양 갈래·포니테일·똥머리)는 둥근 덩어리를 덧붙입니다.
    """
    style = HAIR[kind]
    # "wavy_bun"처럼 이름에 _가 있으면 앞은 원래 머리(base), 뒤는 변형(variant)입니다
    base, _, variant = style.partition("_")
    curly = style in ("curly", "spiky_curly")  # 겉면을 뽀글뽀글하게 할지
    seg, rows = 128, 26
    if curly:
        rows = 40  # 뽀글 혹이 각지지 않게 세로 줄을 더 촘촘히
    hx, hz = RX * 1.08, RZ * (1.11 if kind == "girl" else 1.15)  # 남자는 정수리를 조금 더 봉긋하게
    if base == "wavy":  # 풍성한 머리: 머리통보다 훨씬 큰 껍데기
        hx, hz = RX * 1.13, RZ * 1.22  # 가로는 머리통에 더 가깝게 (처음 1.19는 얼굴 옆이 붕 떠 보였습니다)
    if style == "curly":  # 뽀글 머리: 머리통보다 한 둘레 크게 부푼 둥근 덩어리
        hx, hz = RX * 1.17, RZ * 1.27
    if style == "midpart":  # 윗머리 볼륨이 커서 껍데기를 한 둘레 크게
        hx, hz = RX * 1.1, RZ * 1.21
    if style == "spiky_curly":  # spiky보다 한 둘레만 살짝 부풀립니다 (뽀글 혹이 머리통에 묻히지 않게)
        hx, hz = RX * 1.1, RZ * 1.18
    z_top = HEAD_Z + hz
    chin = HEAD_Z - RZ + 0.005  # 턱선 높이

    def locks(x):
        """아래가 둥근 머리카락 가닥이 나란히 놓인 모양 (0~1). 톱니처럼 뾰족하지 않고 도톰한 가닥으로 보입니다"""
        return abs(math.sin(math.pi * x))

    def end_height(phi):
        """phi = 정면에서 잰 각도. 그 방향의 머리카락 끝 높이"""
        a = abs(phi)
        turn = phi / (2 * math.pi)
        if kind == "girl":
            # 앞머리는 모두 같습니다: 도톰한 가닥 3개로 된 둥근 앞머리
            front = smooth(math.radians(68), math.radians(50), a)  # 1 = 얼굴 앞(앞머리)
            bang = HEAD_Z + 0.082 - 0.024 * locks(turn * 10.8 + 0.5) - 0.02 * (a / math.radians(50)) ** 2
            back = smooth(math.radians(75), math.radians(140), a)
            if style in ("sleek", "lob", "curtain"):
                # 커튼 앞머리 (11.29 실제 유행 확인): 가운데 가르마에서 갈라져 관자놀이 쪽으로 갈수록 길어집니다
                # 이마를 가볍게 덮고, 가운데가 살짝 갈라진 아치 모양
                part = max(0.0, 1 - a / math.radians(7))  # 가운데 가르마의 작은 틈
                bang = HEAD_Z + 0.07 + 0.035 * part - 0.055 * min(1.0, a / math.radians(56)) ** 1.6
            if style == "seethrough":
                # 이마를 커튼 모양으로 연 껍데기 (가닥은 add_see_locks가 따로 얹습니다). 귀는 드러나고 뒤는 곧게 내려옵니다
                fringe = see_hairline(phi)
                long_back = smooth(math.radians(98), math.radians(112), a)
                return fringe + (WAVY_END + 0.02 - fringe) * long_back
            if style == "straight":
                # 기본 스트레이트컷 (11.30 사용자 참고 그림): 눈썹을 덮는 일자 앞머리 + 귀 뒤로 넘겨 곧게 떨어지는 긴 생머리
                #  - 앞머리: 눈썹 높이에서 가지런히 끝나고, 가는 가닥 사이로 얕은 틈만 보입니다
                #  - 옆: 머리카락을 귀 뒤로 넘겨서 귀가 드러납니다 (귀 위에서 끝남)
                #  - 뒤: 귀 바로 뒤부터 허리께까지 곧게 내려옵니다
                x = turn * seg / 6  # 가닥 하나가 세로줄 6칸
                strand = 1 - abs(2 * (x - math.floor(x)) - 1)  # 0 = 가닥 사이 틈, 1 = 가닥 끝
                # 앞머리는 눈썹을 덮고 눈 바로 위에서 끝납니다. 귀 쪽으로 가면서 귀 위 높이로 살짝 올라가 귀를 드러냅니다
                over_ear = smooth(math.radians(58), math.radians(92), a)
                fringe = HEAD_Z - 0.004 - 0.006 * strand * (1 - over_ear) + 0.034 * over_ear
                long_back = smooth(math.radians(98), math.radians(112), a)
                return fringe + (WAVY_END + 0.02 - fringe) * long_back
            if base == "wavy":
                # 가운데 가르마에서 갈라져 볼까지 내려오는 앞머리 (이마가 양파 모양으로 드러남)
                # (11.30 사용자 결정: 처음 만든 풍성한 모양으로 되돌리고, 앞머리만 손그림처럼 볼륨 있게)
                # 이마가 "호리병" 모양으로 드러납니다: 가르마 아래로 좁은 목이 곧게 내려오다가, 양옆으로 비스듬히 벌어져 볼에 닿습니다
                edge = math.radians(62)
                # 가르마 자리(11.30 고침): 실제 가운데 가르마처럼 양쪽 머리가 한 점에서 만나 뾰족하게 모였다가
                # 매끈한 곡선으로 벌어집니다. 처음에는 목 부분을 따로 그려서 위가 네모나게 각지고 꺾인 자국이 보였습니다
                bang = HEAD_Z + 0.172 - 0.257 * min(1.0, a / edge) ** 0.55
                front = 1.0 if a <= edge else 0.0
                # 옆머리는 어깨 위에서 끝나고(팔과 겹치지 않게), 뒤로 갈수록 허리께까지 길어집니다
                shoulder = HEAD_Z - 0.085 - (HEAD_Z - 0.085 - (chin + 0.02)) * smooth(edge, math.radians(84), a)
                grow = smooth(math.radians(88), math.radians(110), a)
                side = shoulder + (WAVY_END + 0.012 * math.sin(phi * 9) - shoulder) * grow
                if variant == "long":  # 물결을 펴서 끝선이 가지런합니다
                    side = shoulder + (WAVY_END - shoulder) * grow
                elif variant == "bob":  # 뒤로 가도 길어지지 않고 턱선 조금 아래에서 끝납니다
                    side = shoulder + (chin - 0.02 - shoulder) * smooth(edge, math.radians(100), a)
                elif variant == "bun":  # 뒷머리를 올려 묶어서 머리에 붙는 짧은 옆·뒷머리
                    # 볼 옆 앞머리 끝(edge)에서 목덜미(150도)까지 끝선을 "한 곡선"으로 잇습니다 (12.2 사용자 피드백: 툭툭 튀어나온 곳).
                    # 처음에는 옆머리 높이를 따로 정해서, 앞머리와 만나는 볼 옆에서 꺾이고 중간에 계단이 생겼습니다.
                    # 앞머리 끝이 내려오던 기울기를 그대로 이어받아 내려가다가, 목덜미에서 평평해지는 곡선(3차 곡선)입니다
                    nape_a = math.radians(150)
                    p0 = HEAD_Z + 0.172 - 0.257  # 앞머리 끝 높이 (위 bang 식에서 a = edge)
                    p1 = HEAD_Z - 0.16  # 목덜미 높이
                    m0 = -0.257 * 0.55 / edge * (nape_a - edge)  # 앞머리 끝의 기울기 (곡선이 꺾이지 않게 맞춤)
                    t = min(1.0, max(0.0, (a - edge) / (nape_a - edge)))
                    side = p0 * (2 * t**3 - 3 * t**2 + 1) + m0 * (t**3 - 2 * t**2 + t) + p1 * (-2 * t**3 + 3 * t**2)
            elif style == "sleek":  # 매끈한 단발: 턱선 바로 위에서 가지런히 끝남
                side = chin + 0.015
            elif style == "lob":  # 긴 단발: 턱 아래, 어깨에 닿을 듯한 길이
                side = chin - 0.045 - 0.015 * back
            elif style == "curtain":  # 커튼 앞머리 + 긴 생머리
                side = chin - 0.02 - 0.1 * smooth(math.radians(70), math.radians(125), a)
            elif style == "bob":  # 단발: 턱선까지
                side = chin
            elif style == "long":  # 긴 생머리: 옆은 턱 아래, 뒤는 등까지
                side = chin - 0.02 - 0.1 * smooth(math.radians(70), math.radians(125), a)
            else:  # 묶은 머리: 머리에 붙는 짧은 옆·뒷머리
                side = HEAD_Z - 0.1 - 0.07 * back
        else:
            front = smooth(math.radians(86), math.radians(64), a)
            sweep = phi / math.radians(64)  # -1 ~ 1
            back = smooth(math.radians(85), math.radians(150), a)
            side = HEAD_Z - 0.065 - 0.105 * back
            if style == "zigzag":  # 톱니 앞머리: 큼직하고 뾰족한 가닥 4개가 이마로 내려옴
                # 가닥 하나의 너비를 세로줄 12칸에 맞춰서, 뾰족한 끝과 파인 곳이 정확히 점 위에 오게 합니다
                x = turn * seg / 12
                tooth = 1 - abs(2 * (x - math.floor(x)) - 1)  # 0 = 파인 곳, 1 = 뾰족한 끝
                bang = HEAD_Z + 0.087 - 0.08 * tooth - 0.015 * sweep**2  # 뾰족한 끝이 눈썹에 닿을 만큼
                # 짧은 남자 머리의 뒷모습 (11.29 실제 커트 사례 확인):
                # 귀 위를 돌아 귀 바로 뒤에서 내려가고, 목덜미 선은 가운데가 살짝 내려온 부드러운 곡선
                behind_ear = smooth(math.radians(92), math.radians(128), a)
                nape = smooth(math.radians(128), math.radians(180), a)
                side = HEAD_Z - 0.04 - 0.1 * behind_ear - 0.022 * nape
            elif base == "spiky":
                # 손그림의 꺾이는 점들을 곧은 선으로 이어 뾰족한 가닥을 만듭니다
                col = turn * seg
                if abs(col) <= 25:
                    for (c0, h0), (c1, h1) in zip(SPIKY_BANG, SPIKY_BANG[1:]):
                        if c0 <= col <= c1:
                            h = h0 + (h1 - h0) * (col - c0) / (c1 - c0)
                            if variant == "crop":  # 앞머리 전체를 위로 올려 짧게 (가닥 모양은 그대로)
                                h += 0.08
                            elif variant == "part":
                                # 옆 가르마: 한쪽(가르마 쪽) 가닥은 들어 올려 이마를 드러내고, 반대쪽은 살짝 더 내려 쓸어 넘긴 느낌
                                h += 0.085 * math.exp(-(((col - 10) / 9) ** 2)) - 0.02 * math.exp(-(((col + 12) / 9) ** 2))
                            return HEAD_Z + h
                behind_ear = smooth(math.radians(92), math.radians(128), a)
                nape = smooth(math.radians(128), math.radians(180), a)
                if variant == "crop":  # 옆은 귀 위에서 끝나 귀가 드러나고, 목덜미도 짧게
                    return HEAD_Z + 0.04 - 0.11 * behind_ear - 0.015 * nape
                return HEAD_Z - 0.04 - 0.1 * behind_ear - 0.022 * nape
            elif style == "midpart":
                # 앞머리 끝선: 가르마(정면)에서 가장 높고, ㅅ자로 내려와 눈썹 바깥(46도)에서 눈썹을 살짝 덮습니다
                edge = math.radians(46)
                fringe_end = HEAD_Z - 0.035
                if a <= edge:
                    return fringe_end + 0.15 * (1 - (a / edge) ** 0.55)
                # 옆·뒤 끝선 (한 곡선): 귀 앞 구레나룻에서 목덜미로 내려가고, 귀 자리(93도)만 둥근 아치로 올라가 귀가 드러납니다
                d = math.degrees(a)
                line = HEAD_Z - 0.06 - 0.095 * smooth(100, 175, d) + 0.095 * math.exp(-(((d - 93) / 11) ** 2))
                temple = 0.045 * math.exp(-(((d - 62) / 7) ** 2))  # 앞머리 끝이 바깥으로 말려 올라가 관자놀이가 살짝 보임
                t = smooth(46, 70, d)
                return fringe_end + (line - fringe_end) * t + temple
            elif style == "sidepart":
                col = turn * seg
                if abs(col) <= 25:
                    pts = SIDEPART_BANG
                    for i in range(1, len(pts) - 2):
                        (c0, h0), (c1, h1) = pts[i], pts[i + 1]
                        if c0 <= col <= c1:
                            # 캣멀롬 곡선: 앞뒤 점의 기울기를 이어받아 꺾임 없이 한 곡선으로 지나갑니다
                            t = (col - c0) / (c1 - c0)
                            m0 = (h1 - pts[i - 1][1]) / (c1 - pts[i - 1][0]) * (c1 - c0)
                            m1 = (pts[i + 2][1] - h0) / (pts[i + 2][0] - c0) * (c1 - c0)
                            h = (h0 * (2 * t**3 - 3 * t**2 + 1) + m0 * (t**3 - 2 * t**2 + t)
                                 + h1 * (-2 * t**3 + 3 * t**2) + m1 * (t**3 - t**2))
                            # 넓은 쪽 앞머리 끝에 도톰한 가닥 3개 느낌만 살짝 (뾰족하지 않게 둥근 물결)
                            if SIDEPART_COL + 4 < col < 23:
                                x = (col - (SIDEPART_COL + 4)) / (23 - (SIDEPART_COL + 4))
                                h -= 0.01 * abs(math.sin(math.pi * x * 3))
                            return HEAD_Z + h
                behind_ear = smooth(math.radians(92), math.radians(128), a)
                nape = smooth(math.radians(128), math.radians(180), a)
                return HEAD_Z - 0.04 - 0.1 * behind_ear - 0.022 * nape
            elif style == "curly":
                # 뽀글 머리: 이마 위에서 둥근 뽀글 덩어리들이 물결처럼 이어지고, 옆은 귀 위쪽을 덮고, 뒤는 목덜미 위에서 끝납니다
                bang = HEAD_Z + 0.105 - 0.022 * locks(turn * CURLY_LUMPS + 0.5) - 0.02 * sweep**2
                behind_ear = smooth(math.radians(92), math.radians(128), a)
                side = HEAD_Z - 0.03 - 0.012 * locks(turn * CURLY_LUMPS + 0.5) - 0.085 * behind_ear
            elif style == "bowl":  # 덮은 머리: 눈썹 위까지 고르게 내려온 앞머리
                bang = HEAD_Z + 0.088 - 0.02 * locks(turn * 8.4 + 0.5) - 0.012 * sweep**2
            elif style == "crop":  # 짧은 머리: 이마가 드러나고 옆도 귀 위까지
                bang = HEAD_Z + 0.15 - 0.012 * locks(turn * 8.4 + 0.5) - 0.03 * sweep**2
                side = HEAD_Z + 0.02 - 0.13 * back
            elif style == "center":  # 가운데 가르마: 가운데가 높고 양옆으로 내려옴
                bang = HEAD_Z + 0.16 - 0.1 * (a / math.radians(64)) ** 0.75
            else:  # part = 옆 가르마: 한쪽으로 쓸어 넘긴 도톰한 앞머리 3가닥
                bang = HEAD_Z + 0.118 - 0.03 * locks(turn * 8.4 + 0.5) - 0.036 * sweep
        return side + (bang - side) * front

    def radius(z):
        """머리 중심보다 아래에서 껍데기가 얼마나 벌어지는지 (1 = 머리 둘레 그대로)"""
        d = HEAD_Z - z
        if style in ("bob", "wavy_bob"):  # 살짝 부풀었다가 끝이 안으로 말립니다
            t = min(1.0, d / (HEAD_Z - chin))
            return 1 + 0.05 * math.sin(math.pi * t) - 0.13 * t**3
        if style == "sleek":  # 거의 곧게 떨어지다 끝만 살짝 안으로
            t = min(1.0, d / (HEAD_Z - chin))
            return 1 + 0.02 * math.sin(math.pi * t) - 0.09 * t**3
        if style == "lob":  # 볼 옆에서 살짝 부풀고 끝이 목 쪽으로 말립니다
            t = min(1.0, d / (HEAD_Z - chin + 0.06))
            return 1 + 0.04 * math.sin(math.pi * t) - 0.17 * t**3
        if style == "wavy_bun":
            # 묶은 머리(12.2 사용자 피드백): 머리를 당겨 묶으면 뒷머리 끝이 머리에 찰싹 붙습니다.
            # 머리통 단면(아래로 갈수록 둥글게 좁아짐)을 그대로 따라가고, 머리카락 두께(0.03)와 약간의 틈만큼만 바깥에 둡니다.
            # 💡 물결 머리 껍데기는 머리통보다 13% 커서(hx), 그 비율만큼 나눠 줘야 머리통 크기에 맞습니다
            head = math.sqrt(max(0.0, 1 - (d / RZ) ** 2))  # 이 높이에서 머리통 단면 크기 (1 = 가장 넓은 곳)
            return (head + 0.14) * RX / hx  # 0.14 ≈ (두께 0.03 + 틈 0.008) ÷ 머리 반지름
        if style in ("long", "curtain", "straight", "seethrough", "wavy_long"):  # 곧게 떨어집니다
            return 1 - 0.1 * min(1.0, d / 0.33) ** 2
        if base in ("zigzag", "spiky", "curly", "midpart"):  # 바가지처럼 벌어지지 않고 뒤통수의 둥근 모양을 따라 목덜미로 좁아집니다
            return math.sqrt(max(0.0, 1 - (d / (RZ * 1.1)) ** 2))
        return 1 - 0.13 * min(1.0, d / 0.175) ** 2  # 머리에 붙어 내려갑니다

    def volume(z, phi):
        """wavy 전용: 머리 중심 아래에서 옆·뒤로 얼마나 부푸는지 (1 = 그대로). 물결도 여기서 넣습니다"""
        if style != "wavy" or z >= HEAD_Z:
            return radius(z) if z < HEAD_Z else 1.0  # wavy 변형은 각자의 둘레(단발·생머리·묶은 머리)를 씁니다
        a = abs(phi)
        t = min(1.0, (HEAD_Z - z) / (HEAD_Z - WAVY_END))  # 0 = 머리 중심 높이, 1 = 머리카락 끝
        weight = 0.3 + 0.7 * smooth(math.radians(50), math.radians(95), a)  # 얼굴 앞쪽은 덜 부풉니다
        # (11.30 "가오리 같다"는 피드백으로 옆으로 퍼지는 양을 절반 아래로 줄임. 처음 값은 0.15 + 0.13)
        amount = 0.06 + 0.05 * math.sin(a) ** 2  # 옆이 가장 풍성하고 뒤통수 쪽은 조금 덜
        # 머리 중심 높이에서는 0에서 시작해(위쪽 껍데기와 매끈하게 이어짐) 어깨께에서 가장 부풀고 끝으로 갈수록 모입니다
        bulge = amount * weight * math.sin(math.pi * t**0.8)
        wave = 0.022 * t * math.sin(t * 15 + 3 * phi)  # 아래로 갈수록 커지는 물결
        return 1 + bulge + wave - 0.1 * t**2

    def tuck_to_head(r, z, z_end, phi, dx, dy, hy):
        """
        묶은 머리의 뒷머리 끝선을 피부에 찰싹 붙입니다 (12.2 사용자 피드백: 갈색 머리카락 끝이 피부 위에 턱처럼 떠 있음).
        머리카락은 두께 0.03짜리 껍데기라 끝에서 그만큼 계단이 생깁니다. 끝에서 0.06 위부터 겉면을 점점 피부 쪽으로
        끌어내려, 끝에서는 피부와 거의 같은 높이가 되게 합니다. 남는 두께는 머리통 안으로 들어가 보이지 않습니다.
        💡 뒷머리만 붙입니다 (사용자 확정: 앞머리·옆머리는 그대로). 귀 뒤(정면에서 115도)부터 서서히 붙기 시작해
           뒤통수 쪽(140도 넘어)에서 완전히 붙습니다. 귀 위까지 붙이면 귀 모양대로 혹이 생깁니다
        """
        tuck = smooth(z_end + 0.06, z_end, z) * smooth(math.radians(115), math.radians(140), abs(phi))
        if tuck <= 0:
            return r
        # 이 높이에서 머리통 단면 크기 (1 = 가장 넓은 곳) + 피부와의 틈 (머리 반지름의 1.2% ≈ 0.003)
        size = math.sqrt(max(0.0, 1 - ((HEAD_Z - z) / RZ) ** 2)) + 0.012
        # 머리카락 점 (dx·hx·r, 0.01 + dy·hy·r)이 머리통 타원(가로 RX·size,앞뒤 RY·size) 위에 오는 r을 구합니다 (2차 방정식)
        a = (dx * hx / RX) ** 2 + (dy * hy / RY) ** 2
        b = 2 * 0.01 * dy * hy / RY**2
        c = (0.01 / RY) ** 2 - size**2
        flush = (-b + math.sqrt(max(0.0, b * b - 4 * a * c))) / (2 * a)
        r = r + (flush - r) * tuck
        # 귀는 머리통 밖으로 튀어나와 있어서, 그대로 붙이면 귀가 머리카락을 뚫고 나옵니다.
        # 귀(+ 머리카락 두께와 틈) 안에 들어간 점은 귀 바깥까지 조금씩 밀어냅니다
        for _ in range(40):
            x, y = dx * hx * r, 0.01 + dy * hy * r
            ear = ((abs(x) - RX * 0.97) / 0.066) ** 2 + ((y - 0.015) / 0.078) ** 2 + ((z - (HEAD_Z - 0.035)) / 0.088) ** 2
            if ear >= 1:
                break
            r *= 1.01
        return r

    bm = bmesh.new()
    top = bm.verts.new((0, 0.01, z_top))
    cols = []
    for k in range(seg):
        phi = 2 * math.pi * k / seg - math.pi
        dx, dy = math.sin(phi), -math.cos(phi)
        hy = RY * (1.08 if dy < 0 else 1.13)  # 뒤통수는 조금 더 볼록하게
        if style == "midpart" and dy < 0:
            hy = RY * 1.13  # 앞머리가 이마 앞으로 살짝 나옵니다 (옆모습 사진)
        z_end = end_height(phi)
        col = []
        for j in range(1, rows + 1):
            z = z_top - (z_top - z_end) * (1 - math.cos(j / rows * math.pi / 2))
            r = math.sqrt(max(0.0, 1 - ((z - HEAD_Z) / hz) ** 2)) if z >= HEAD_Z else radius(z)
            if base == "wavy" and z < HEAD_Z:
                r = volume(z, phi)
            if base == "wavy":
                # 앞머리 볼륨: 가르마 양옆(정면에서 35도쯤)의 머리카락을 바깥으로 도톰하게 부풀립니다. 가르마 자리는 그대로라 골이 집니다
                a = abs(phi)
                # (sin을 1.5제곱: 가르마 바로 옆에서는 천천히 부풀어, 가르마가 깊게 패인 주름처럼 보이지 않습니다)
                puff = math.sin(math.pi * min(1.0, a / math.radians(70))) ** 1.5 * smooth(-0.12, 0.02, z - HEAD_Z)
                r *= 1 + 0.075 * puff
            if style == "midpart":
                # 커튼 앞머리 볼륨: 가르마 양옆이 도톰하게 부풀고(가르마 자리는 그대로라 얕은 골), 앞머리 끝 쪽은 바깥으로 C자로 말립니다
                a = abs(phi)
                puff = math.sin(math.pi * min(1.0, a / math.radians(80))) ** 1.5 * smooth(-0.1, 0.03, z - HEAD_Z)
                curl = math.exp(-(((a - math.radians(48)) / math.radians(16)) ** 2)) * smooth(0.07, 0.0, z - z_end)
                r *= 1 + 0.07 * puff + 0.022 * curl
            if style == "sidepart":
                # 뿌리 볼륨: 가르마 바로 옆 넓은 쪽 앞머리를 살짝 바깥으로 띄워, 쓸어 넘긴 앞머리가 봉긋해 보이게 합니다
                c = phi / (2 * math.pi) * seg  # 💡 col은 이 반복문에서 점 목록 이름이라 c로 씁니다
                lift = math.exp(-(((c - (SIDEPART_COL + 9)) / 10) ** 2)) * smooth(-0.06, 0.06, z - HEAD_Z)
                r *= 1 + 0.06 * lift
            if style == "wavy_bun" and z < HEAD_Z:
                r = tuck_to_head(r, z, z_end, phi, dx, dy, hy)
            if curly:
                # 뽀글뽀글: 둘레 방향과 높이 방향으로 번갈아 튀어나온 둥근 혹을 만듭니다.
                # 줄마다 반 칸씩 엇갈리게 놓아(벽돌 쌓기처럼) 바둑판 줄무늬로 보이지 않게 합니다
                ring = (z_top - z) / 0.11  # 높이 방향 혹 하나의 크기 0.11
                shift = 0.5 * math.floor(ring)  # 줄마다 반 칸 엇갈림
                u = abs(math.sin(math.pi * (phi / (2 * math.pi) * CURLY_LUMPS + shift)))
                v = abs(math.sin(math.pi * ring))
                depth = CURLY_DEPTH * (0.6 if style == "spiky_curly" else 1.0)  # spiky 변형은 혹을 작게 (옆으로 퍼지지 않게)
                r *= 1 + depth * (u * v) ** 0.6 * smooth(0.0, 0.03, z_top - z)  # 정수리 한가운데는 매끈하게
            col.append(bm.verts.new((dx * hx * r, 0.01 + dy * hy * r, z)))
        cols.append(col)
    for k in range(seg):
        a, b = cols[k], cols[(k + 1) % seg]
        bm.faces.new((top, a[0], b[0]))
        for j in range(rows - 1):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    if style == "seethrough":
        add_see_locks(bm, hx, RY * 1.08, hz)
    if base == "wavy":
        # 정수리 볼륨: 가르마 양옆을 봉긋하게 올리고 한가운데는 눌러, 위에서 봐도 두 갈래로 부푼 모양이 되게 합니다
        for v in bm.verts:
            if v.co.z > HEAD_Z + 0.05 and v.co.y < 0.14:
                fade = smooth(0.14, 0.0, v.co.y) * smooth(0.05, 0.2, v.co.z - HEAD_Z)  # 뒤통수·아래쪽으로 갈수록 사라집니다
                # 양옆은 완만하게 봉긋, 가르마는 얕고 가는 선으로만 (깊게 파면 머리가 둘로 쪼개진 것처럼 보입니다)
                v.co.z += fade * (0.016 * math.sin(math.pi * min(1.0, abs(v.co.x) / 0.22)) ** 1.5 - 0.005 * math.exp(-((v.co.x / 0.016) ** 2)))
    if style == "twin":
        # 귀 뒤로 낮게 묶은 양 갈래 머리 (통통한 물방울 모양)
        for sgn in (-1, 1):
            add_ellipsoid(bm, (sgn * 0.275, 0.075, HEAD_Z - 0.15), (0.075, 0.072, 0.105), seg=20, rings=12)
    elif style == "ponytail":
        # 뒤통수 위쪽에서 묶어 아래로 늘어뜨린 머리
        add_ellipsoid(bm, (0, 0.27, HEAD_Z + 0.07), (0.06, 0.055, 0.06), seg=16, rings=10)
        add_ellipsoid(bm, (0, 0.335, HEAD_Z - 0.06), (0.078, 0.07, 0.15), seg=20, rings=12)
    elif style == "spiky_part":
        # 옆 가르마 선: 앞머리를 들어 올린 쪽 정수리에 얕고 가는 골을 앞에서 뒤로 냅니다
        part_x = 0.07  # 앞머리를 들어 올린 쪽(세로줄 번호 +, x +)과 같은 쪽
        for v in bm.verts:
            if v.co.z > HEAD_Z + 0.08 and v.co.y < 0.12:
                fade = smooth(0.12, -0.05, v.co.y) * smooth(0.08, 0.16, v.co.z - HEAD_Z)
                v.co.z -= fade * 0.006 * math.exp(-(((v.co.x - part_x) / 0.014) ** 2))
    elif style == "midpart":
        # 정수리: 가르마 양옆을 봉긋하게, 한가운데는 얕은 선으로 (wavy와 같은 방식, 깊게 파면 쪼개져 보입니다)
        for v in bm.verts:
            if v.co.z > HEAD_Z + 0.05 and v.co.y < 0.14:
                fade = smooth(0.14, 0.0, v.co.y) * smooth(0.05, 0.2, v.co.z - HEAD_Z)
                v.co.z += fade * (0.015 * math.sin(math.pi * min(1.0, abs(v.co.x) / 0.22)) ** 1.5 - 0.006 * math.exp(-((v.co.x / 0.015) ** 2)))
    elif style == "sidepart":
        # 가르마 선: 앞머리 가르마 자리에서 정수리 뒤쪽까지 얕고 가는 골을 냅니다 (깊게 파면 머리가 쪼개져 보입니다)
        part_x = math.sin(2 * math.pi * SIDEPART_COL / 128) * hx
        for v in bm.verts:
            if v.co.z > HEAD_Z + 0.08 and v.co.y < 0.1:
                fade = smooth(0.1, -0.08, v.co.y) * smooth(0.08, 0.15, v.co.z - HEAD_Z)
                v.co.z -= fade * 0.007 * math.exp(-(((v.co.x - part_x) / 0.013) ** 2))
    elif style in ("bun", "wavy_bun"):
        # 정수리의 동그란 똥머리
        add_ellipsoid(bm, (0, 0.06, z_top + 0.035), (0.1, 0.095, 0.08), seg=20, rings=12)
    obj = finish("Hair", bm, material, parent)
    # 종이처럼 얇지 않게 안쪽으로 두께를 줍니다
    solid = obj.modifiers.new("Thickness", "SOLIDIFY")
    solid.thickness = 0.03
    solid.offset = -1
    solid.use_rim_only = True  # 안쪽 면은 머리에 가려 보이지 않으므로 테두리만 만듭니다 (그릴 점이 절반)
    return obj


# ---- 옷 (꾸미기 5부위: 상의·하의·장갑·목도리·신발) -------------------------------
# 부위마다 고를 수 있는 모양과 색입니다. (디자인 시안, 11.28)
DEFAULT_OUTFIT = {
    "girl": dict(top="cardigan", bottom="skirt", gloves="none", scarf="none", shoes="loafer"),
    "boy": dict(top="cardigan", bottom="shorts", gloves="none", scarf="none", shoes="loafer"),
}
ITEM_COLORS = {
    "sweater": "#d4453e", "sweater_band": "#fbf3e4",
    "puffer": "#3f7f62", "fur": "#fbf3e4",
    "hoodie": "#8f88cc", "santa": "#c9302c", "belt": "#2a2a2e", "buckle": "#f0c24a",
    "pants": "#6b5a4a",
    "mitten": "#d4453e", "knit": "#f0c24a",
    "scarf": "#d4453e",
    "boots": "#8a5a3c", "sneaker": "#d4453e", "sole": "#fbfbfb",
}


# 고를 수 있는 색 (11.28 사용자 확정: 모든 옷·액세서리는 색을 고를 수 있음). 다섯 부위가 같은 색 목록을 씁니다
COLORS = {
    "red": "#d4453e", "pink": "#f4b9c1", "yellow": "#e9b53c", "green": "#3f7f62", "sky": "#a9c3e6",
    "navy": "#2f3f6b", "purple": "#8f88cc", "brown": "#8a5a3c", "cream": "#f6ecd9", "black": "#2b2b31",
}
# 머리 색 (12.2 사용자 요청: 머리 색도 고름). 옷 색 목록은 머리로는 어색한 색이 많아서 머리에 어울리는 색을 따로 둡니다.
# 💡 lib/character/parts.ts의 HAIR_COLORS와 같아야 합니다. 여자 기본은 brown, 남자 기본은 chocolate (PALETTE의 hair 색)
HAIR_COLORS = {
    "brown": "#8a5a3c", "chocolate": "#4a3427", "black": "#2b2b31", "blonde": "#e0b866", "orange": "#c8743a",
    "wine": "#9c3b3b", "pink": "#f4b9c1", "purple": "#8f88cc", "sky": "#a9c3e6", "silver": "#d8d4cf",
}
# 재질 이름 → 그 재질의 색을 정하는 부위 (예: 운동화 몸통 색은 신발 색을 따릅니다. 털·밑창·줄무늬는 늘 흰색)
COLOR_PART = {
    "hair": "hair",  # 12.2: 머리 색도 고릅니다 (색 목록은 HAIR_COLORS)
    "top": "top", "bottom": "bottom", "mitten": "gloves", "knit": "gloves",
    "scarf": "scarf", "shoe": "shoes", "boots": "shoes", "sneaker": "shoes",
}


def puffer_profile():
    """패딩 점퍼 옆모습 선: 가로 누빔 때문에 올록볼록합니다"""
    pts = [(0.125, 0.186)]
    for i in range(25):
        t = i / 24
        z = 0.192 + (0.43 - 0.192) * t
        r = 0.17 + (0.126 - 0.17) * t**1.6 + 0.011 * abs(math.sin(math.pi * 4 * t))
        pts.append((r, z))
    return pts + [(0.08, 0.455), (0.045, 0.462)]


def add_ring(bm, radius, z, tube, sy=1.0, seg=32, squash=1.0):
    """도넛 모양 고리 (목도리, 털 깃)"""
    circle = [
        (radius + tube * math.cos(a), z + tube * squash * math.sin(a))
        for a in np.linspace(-math.pi / 2, 1.5 * math.pi, 13)
    ]
    add_lathe(bm, circle, seg=seg, sy=sy, cap_bottom=False, cap_top=False)


def build_torso(parent, kind, mats, outfit):
    """목·상의·옷깃·리본/넥타이·단추·목도리·하의(허리 쪽)"""
    girl = kind == "girl"
    top = outfit["top"]
    profile = puffer_profile() if top == "puffer" else TOP_PROFILE

    def front_y(z, extra=0.0):
        return -(profile_radius(profile, z) * TORSO_DEPTH + extra)

    bm = bmesh.new()
    add_lathe(bm, [(0.05, 0.42), (0.05, 0.50)], seg=16)
    finish("Neck", bm, mats("skin"), parent)

    bm = bmesh.new()
    add_lathe(bm, profile, seg=40, sy=TORSO_DEPTH)
    finish("Top", bm, mats("top"), parent)

    if top == "cardigan":
        # 옷깃: 목을 두르는 띠. 앞쪽 양옆이 뾰족하게 내려옵니다
        def collar_mod(a, i):
            if i > 0:
                return 1.0
            front = max(0.0, -math.sin(a))  # 앞(-Y)일수록 1
            return 1 + 0.32 * front**3 * abs(math.cos(a)) * 2.2

        bm = bmesh.new()
        add_lathe(bm, [(0.108, 0.424), (0.088, 0.444), (0.06, 0.462)], seg=32, sy=0.86, mod=collar_mod, cap_bottom=False, cap_top=False)
        collar = finish("Collar", bm, mats("collar"), parent)
        thick = collar.modifiers.new("Thickness", "SOLIDIFY")
        thick.thickness = 0.008

        bm = bmesh.new()
        if girl:
            # 리본: 매듭 + 양쪽 고리 + 아래로 늘어진 끈
            z = 0.426
            y = front_y(z, 0.012)
            add_ellipsoid(bm, (0, y - 0.004, z), (0.014, 0.012, 0.014), seg=10, rings=8)
            for sgn in (-1, 1):
                add_ellipsoid(bm, (sgn * 0.038, y, z + 0.004), (0.032, 0.011, 0.021), seg=14, rings=8)
                add_ellipsoid(bm, (sgn * 0.016, y - 0.002, z - 0.03), (0.011, 0.008, 0.026), seg=10, rings=8)
            finish("Ribbon", bm, mats("accent"), parent)
        else:
            # 넥타이: 매듭 + 길쭉한 몸
            add_ellipsoid(bm, (0, front_y(0.432, 0.008), 0.432), (0.016, 0.011, 0.014), seg=10, rings=8)
            add_ellipsoid(bm, (0, front_y(0.388, 0.002), 0.388), (0.02, 0.009, 0.04), seg=12, rings=10)
            finish("Tie", bm, mats("accent"), parent)

        bm = bmesh.new()
        for z in (0.3, 0.342, 0.384) if girl else (0.275, 0.31):
            add_ellipsoid(bm, (0, front_y(z, -0.002), z), (0.011, 0.008, 0.011), seg=10, rings=6)
        finish("Buttons", bm, mats("button"), parent)

    elif top == "sweater":
        # 니트 스웨터: 도톰한 목둘레 + 가슴의 흰 줄무늬 띠
        bm = bmesh.new()
        add_ring(bm, 0.076, 0.452, 0.02, sy=0.9)
        finish("TopNeck", bm, mats("top"), parent)
        bm = bmesh.new()
        band = [(profile_radius(profile, z) + 0.004, z) for z in (0.318, 0.326, 0.35, 0.374, 0.382)]
        band[0] = (band[0][0] - 0.006, band[0][1])
        band[-1] = (band[-1][0] - 0.006, band[-1][1])
        add_lathe(bm, band, seg=40, sy=TORSO_DEPTH, cap_bottom=False, cap_top=False)
        finish("TopBand", bm, mats("sweater_band"), parent)

    elif top == "hoodie":
        # 후드티: 도톰한 목둘레 + 등 뒤로 넘긴 모자 + 앞주머니 + 흰 끈 두 줄
        bm = bmesh.new()
        add_ring(bm, 0.084, 0.45, 0.024, sy=0.9)
        add_ellipsoid(bm, (0, 0.085, 0.425), (0.11, 0.06, 0.065), seg=18, rings=12)  # 넘긴 모자
        add_ellipsoid(bm, (0, front_y(0.295, -0.002), 0.295), (0.075, 0.014, 0.034), seg=16, rings=8)  # 앞주머니
        finish("TopHood", bm, mats("top"), parent)
        bm = bmesh.new()
        for sgn in (-1, 1):
            add_ellipsoid(bm, (sgn * 0.03, front_y(0.385, 0.003), 0.385), (0.0055, 0.0055, 0.034), seg=8, rings=8)
            add_ellipsoid(bm, (sgn * 0.03, front_y(0.35, 0.004), 0.35), (0.009, 0.008, 0.009), seg=8, rings=6)
        finish("TopString", bm, mats("fur"), parent)

    elif top == "santa":
        # 산타 옷: 흰 털 깃·밑단·앞섶 + 검은 허리띠와 금색 버클
        def band(z0, z1, extra):
            zs = [z0, z0 + 0.005, (z0 + z1) / 2, z1 - 0.005, z1]
            pts = [(profile_radius(profile, z) + extra, z) for z in zs]
            pts[0] = (pts[0][0] - extra, z0)
            pts[-1] = (pts[-1][0] - extra, z1)
            return pts

        bm = bmesh.new()
        add_ring(bm, 0.09, 0.446, 0.026, sy=0.9)
        add_lathe(bm, band(0.236, 0.272, 0.01), seg=40, sy=TORSO_DEPTH, cap_bottom=False, cap_top=False)
        add_ellipsoid(bm, (0, front_y(0.37, -0.004), 0.37), (0.017, 0.012, 0.06), seg=10, rings=10)  # 앞섶
        finish("TopFur", bm, mats("fur"), parent)
        bm = bmesh.new()
        add_lathe(bm, band(0.288, 0.316, 0.005), seg=40, sy=TORSO_DEPTH, cap_bottom=False, cap_top=False)
        finish("TopBelt", bm, mats("belt"), parent)
        bm = bmesh.new()
        add_ellipsoid(bm, (0, front_y(0.302, 0.004), 0.302), (0.024, 0.01, 0.02), seg=10, rings=8)
        finish("TopBuckle", bm, mats("buckle"), parent)

    else:
        # 패딩 점퍼: 복슬복슬한 털 깃 + 앞 단추 두 개
        bm = bmesh.new()
        add_ring(bm, 0.092, 0.446, 0.027, sy=0.9)
        finish("TopFur", bm, mats("fur"), parent)
        bm = bmesh.new()
        for z in (0.36, 0.29):
            add_ellipsoid(bm, (0, front_y(z, -0.002), z), (0.013, 0.009, 0.013), seg=10, rings=6)
        finish("Buttons", bm, mats("button"), parent)

    # 목도리 (11.28 한 가지로 확정): 턱 밑을 덮는 두툼한 고리 + 옆쪽 매듭에서 앞으로 늘어진 납작한 자락 하나.
    # 자락 끝에는 흰 줄무늬 두 줄과 술이 있습니다
    scarf = outfit["scarf"]
    if scarf != "none":
        bm = bmesh.new()
        stripe = bmesh.new()

        def tail(x, y, z_top, length, tilt):
            """납작한 자락 하나 + 끝의 줄무늬 두 줄 + 술. tilt만큼 좌우로 기울어집니다"""
            half = length / 2
            zc = z_top - half
            c, sn = math.cos(tilt), math.sin(tilt)

            def at(lx, d):
                # 자락 가운데에서 옆으로 lx, 자락 방향으로 d만큼 떨어진 자리
                return (x + lx * c + d * sn, y, zc - lx * sn + d * c)

            add_slab(bm, (x, y, zc), (0.04, 0.012, half), tilt)
            for dz in (0.03, 0.052):
                add_slab(stripe, at(0, -half + dz), (0.0415, 0.0135, 0.0065), tilt)
            for k in range(4):
                add_ellipsoid(stripe, at((k - 1.5) * 0.02, -half - 0.008), (0.006, 0.006, 0.016), seg=8, rings=6)

        add_ring(bm, 0.114, 0.442, 0.042, sy=0.92, squash=0.82)
        y = front_y(0.36, 0.022)
        add_ellipsoid(bm, (0.078, y + 0.012, 0.425), (0.04, 0.026, 0.034), seg=12, rings=8)  # 매듭
        tail(0.08, y, 0.425, 0.15, math.radians(-5))
        finish("Scarf", bm, mats("scarf"), parent)
        finish("ScarfStripe", stripe, mats("fur"), parent)

    bottom = outfit["bottom"]
    bm = bmesh.new()
    if bottom == "skirt":
        # 주름치마: 밑단으로 갈수록 주름이 깊어집니다
        weight = [1.0, 0.6, 0.15, 0.0]
        add_lathe(
            bm,
            [(0.182, 0.15), (0.168, 0.185), (0.15, 0.225), (0.135, 0.25)],
            seg=72,
            sy=0.84,
            mod=lambda a, i: 1 + 0.04 * weight[i] * tri(a / (2 * math.pi) * 18),
        )
    else:
        # 바지의 허리 부분 (가랑이 아래 자락은 다리와 함께 움직이도록 다리 쪽에 있습니다)
        add_lathe(bm, [(0.118, 0.172), (0.142, 0.19), (0.146, 0.25)], seg=32, sy=0.8)
    finish("Bottom", bm, mats("bottom"), parent)


def build_arm(root, side, mats, outfit):
    """팔: 차렷 자세(아래로 뻗음)로 만든 뒤 옆으로 벌려 둡니다. 앱에서는 ArmL·ArmR 노드를 돌려 흔듭니다"""
    sgn = 1 if side == "L" else -1  # 캐릭터의 왼쪽이 +X
    pivot = add_pivot(f"Arm{side}", (sgn * SHOULDER[0], SHOULDER[1], SHOULDER[2]), root)
    rest = add_pivot(f"Arm{side}_Rest", (0, 0, 0), pivot)
    rest.rotation_euler = (0, -sgn * ARM_SPREAD, 0)
    top = outfit["top"]

    bm = bmesh.new()
    if top == "puffer":
        sleeve = [(0.044, -0.172), (0.05, -0.166), (0.05, -0.15)]
        sleeve += [(0.058 + 0.01 * abs(math.sin(math.pi * 3 * t)), -0.145 + 0.125 * t) for t in np.linspace(0, 1, 16)]
        sleeve += [(0.03, 0.012)]
    else:
        sleeve = [
            (0.044, -0.172), (0.05, -0.166), (0.05, -0.146),  # 소매 끝 고무단
            (0.059, -0.138), (0.063, -0.085), (0.054, -0.025), (0.03, 0.012),
        ]
    add_lathe(bm, sleeve, seg=20)
    finish(f"Arm{side}_Sleeve", bm, mats("top"), rest, local=True)
    if top == "santa":
        # 산타 옷은 소매 끝에도 흰 털
        bm = bmesh.new()
        add_lathe(bm, [(0.046, -0.176), (0.058, -0.17), (0.058, -0.142), (0.05, -0.136)], seg=20)
        finish(f"Arm{side}_Fur", bm, mats("fur"), rest, local=True)
    if top == "sweater":
        bm = bmesh.new()
        add_lathe(bm, [(0.058, -0.118), (0.066, -0.112), (0.067, -0.082), (0.058, -0.076)], seg=20, cap_bottom=False, cap_top=False)
        finish(f"Arm{side}_Band", bm, mats("sweater_band"), rest, local=True)

    gloves = outfit["gloves"]
    bm = bmesh.new()
    if gloves == "none":
        add_ellipsoid(bm, (0, 0, -0.19), (0.036, 0.031, 0.04), seg=14, rings=10)
        finish(f"Arm{side}_Hand", bm, mats("skin"), rest, local=True)
        return
    # 장갑: 손보다 조금 큰 벙어리 모양 + 엄지 + 손목단
    add_ellipsoid(bm, (0, 0, -0.2), (0.044, 0.037, 0.048), seg=14, rings=10)
    add_ellipsoid(bm, (0, -0.032, -0.19), (0.017, 0.019, 0.022), seg=10, rings=8)
    if gloves == "knit":
        add_lathe(bm, [(0.046, -0.176), (0.051, -0.172), (0.051, -0.158), (0.046, -0.154)], seg=18)
    finish(f"Arm{side}_Glove", bm, mats(gloves), rest, local=True)
    if gloves == "mitten":
        bm = bmesh.new()
        add_lathe(bm, [(0.046, -0.184), (0.057, -0.178), (0.057, -0.156), (0.046, -0.15)], seg=18)
        finish(f"Arm{side}_GloveFur", bm, mats("fur"), rest, local=True)


def build_leg(root, side, mats, outfit):
    """다리·양말·신발. 앱에서는 LegL·LegR 노드를 돌려 걷게 합니다"""
    sgn = 1 if side == "L" else -1
    x = sgn * HIP[0]
    pivot = add_pivot(f"Leg{side}", (x, HIP[1], HIP[2]), root)
    bottom, shoes = outfit["bottom"], outfit["shoes"]

    bm = bmesh.new()
    add_lathe(bm, [(0.046, 0.03), (0.05, 0.1), (0.054, 0.225)], seg=18, cx=x)
    finish(f"Leg{side}_Skin", bm, mats("skin"), pivot)

    sock_top = 0.118 if bottom == "skirt" else 0.088
    bm = bmesh.new()
    add_lathe(bm, [(0.052, 0.03), (0.056, sock_top - 0.01), (0.057, sock_top), (0.05, sock_top + 0.002)], seg=18, cx=x)
    finish(f"Leg{side}_Sock", bm, mats("sock"), pivot)

    bm = bmesh.new()
    if shoes == "loafer":
        add_ellipsoid(bm, (x, -0.022, 0.03), (0.06, 0.088, 0.04), seg=18, rings=12, min_z=0.0)
        finish(f"Leg{side}_Shoe", bm, mats("shoe"), pivot)
    elif shoes == "boots":
        # 털 부츠: 발 + 발목 위로 올라오는 통 + 위쪽 털 테두리
        add_ellipsoid(bm, (x, -0.024, 0.032), (0.064, 0.092, 0.044), seg=18, rings=12, min_z=0.0)
        add_lathe(bm, [(0.06, 0.03), (0.063, 0.1)], seg=18, cx=x)
        finish(f"Leg{side}_Shoe", bm, mats("boots"), pivot)
        bm = bmesh.new()
        add_lathe(bm, [(0.058, 0.082), (0.073, 0.088), (0.073, 0.112), (0.056, 0.118)], seg=18, cx=x)
        finish(f"Leg{side}_ShoeFur", bm, mats("fur"), pivot)
    else:
        # 운동화: 색 있는 몸 + 흰 밑창
        add_ellipsoid(bm, (x, -0.022, 0.036), (0.058, 0.086, 0.04), seg=18, rings=12, min_z=0.012)
        finish(f"Leg{side}_Shoe", bm, mats("sneaker"), pivot)
        bm = bmesh.new()
        add_ellipsoid(bm, (x, -0.024, 0.016), (0.063, 0.093, 0.022), seg=18, rings=10, min_z=0.0)
        finish(f"Leg{side}_ShoeSole", bm, mats("sole"), pivot)

    if bottom != "skirt":
        low = 0.118 if bottom == "shorts" else 0.052  # 반바지는 무릎 위, 긴바지는 발목까지
        if bottom == "pants" and shoes == "boots":
            # 긴바지 + 털 부츠 (11.29 미팅 #22): 바짓단이 발목까지 내려오면 부츠의 털 테두리(반지름 0.073)가
            # 바지(반지름 0.068)를 뚫고 나와 서로 겹쳐 보입니다. 바짓단을 털 테두리 안쪽 높이에서 끝내,
            # 바지를 부츠 안에 넣어 신은 모습으로 만듭니다.
            low = 0.104
        bm = bmesh.new()
        add_lathe(bm, [(0.064, low), (0.068, low + 0.008), (0.068, 0.2), (0.05, 0.225)], seg=20, cx=x)
        finish(f"Leg{side}_Bottom", bm, mats("bottom"), pivot)


def build_character(kind, outfit=None):
    colors = PALETTE[kind]
    outfit = {**DEFAULT_OUTFIT[kind], **(outfit or {})}
    base = {
        "skin": (SKIN, 0.85), "hair": (colors["hair"], 0.7), "collar": (colors["collar"], 0.85),
        "accent": (colors["accent"], 0.85), "sock": (colors["sock"], 0.85),
        "shoe": (colors["shoe"], 0.45), "button": (colors["button"], 0.5),
        # 상의·하의 색은 고른 모양에 따라 달라집니다 (가디건·치마·반바지는 캐릭터 기본색)
        "top": (ITEM_COLORS.get(outfit["top"], colors["top"]), 0.85),
        "bottom": (ITEM_COLORS.get(outfit["bottom"], colors["bottom"]), 0.85),
    }
    cache = {}

    def mats(key):
        """이름으로 재질을 꺼냅니다 (처음 쓸 때 한 번만 만듭니다)"""
        if key not in cache:
            hex_color, rough = base.get(key) or (ITEM_COLORS[key], 0.85)
            # 색을 따로 골랐으면(예: top_color="red") 그 색을 씁니다
            picked = outfit.get(COLOR_PART.get(key, "") + "_color")
            if picked:
                hex_color = (HAIR_COLORS if key == "hair" else COLORS)[picked]
            cache[key] = make_material(key.capitalize() + "Color", hex_color, rough=rough)
            # 앱용 묶음 파일을 만들 때 쓰는 꼬리표: 색을 고르는 부위면 "part:부위", 아니면 정해진 색
            cache[key]["tag"] = "part:" + COLOR_PART[key] if key in COLOR_PART else hex_color
        return cache[key]

    root = add_pivot("Chibi", (0, 0, 0))
    head = add_pivot("Head", (0, 0, NECK_Z), root)
    torso = add_pivot("Torso", (0, 0, 0), root)
    build_head(head, kind, make_face_atlas())
    build_hair(head, kind, mats("hair"))
    build_torso(torso, kind, mats, outfit)
    for side in ("L", "R"):
        build_arm(root, side, mats, outfit)
        build_leg(root, side, mats, outfit)


# ---- 미리보기 그림 -----------------------------------------------------------
def render_previews(prefix, views=("front", "quarter", "side", "back"), size=(600, 760), target=None, ortho=1.3):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("World")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = linear("#efe6d6")
    bg.inputs["Strength"].default_value = 0.9
    scene.world = world

    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 2.6
    sun.data.angle = math.radians(20)
    bpy.context.collection.objects.link(sun)

    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = ortho
    bpy.context.collection.objects.link(cam)
    scene.camera = cam

    target = Vector((0, 0, 0.47)) if target is None else target
    for name, deg in (("front", 0), ("quarter", 35), ("side", 90), ("back", 180)):
        if name not in views:
            continue
        a = math.radians(deg)
        direction = Vector((math.sin(a), -math.cos(a), 0.12)).normalized()
        cam.location = target + direction * 4
        cam.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
        # 해는 늘 카메라의 왼쪽 위에서 비춥니다
        light_dir = Vector((math.sin(a - 0.6), -math.cos(a - 0.6), 0.9)).normalized()
        sun.rotation_euler = light_dir.to_track_quat("Z", "Y").to_euler()
        scene.render.filepath = f"{prefix}_{name}.png"
        bpy.ops.render.render(write_still=True)


# ---- 앱용 묶음 파일 (--kit) ---------------------------------------------------
# 앱은 캐릭터 파일 하나(chibi.glb)만 받습니다. 그 안에 여자·남자 머리와 모든 옷 모양이 조각조각 들어 있고,
# 조각마다 꼬리표가 붙어 있습니다. 앱은 주민이 고른 옷에 맞는 조각만 골라 색을 칠해 한 덩어리로 합칩니다.
#   when  : 이 조각을 쓰는 조건. 예) "base=girl" / "top=santa" / "scarf=muffler;top=puffer" / ""(항상)
#   color : "part:top"(상의 색을 따름) 또는 "#rrggbb"(정해진 색). 얼굴은 그림을 그대로 쓰므로 "#ffffff"
#   limb  : 걸을 때 흔드는 부위 번호. 0 = 몸·머리(고정), 1 = 왼팔, 2 = 오른팔, 3 = 왼다리, 4 = 오른다리
LIMBS = {"ArmL": 1, "ArmR": 2, "LegL": 3, "LegR": 4}


def depends_on(name, outfit=None):
    """조각 이름 → 그 조각의 모양을 정하는 것들. outfit을 주면 "긴바지의 다리 자락은 신발에 따라 달라진다"까지 반영합니다"""
    if outfit and name.endswith("_Bottom") and outfit["bottom"] == "pants":
        return ("bottom", "shoes")  # 긴바지는 털 부츠일 때 바짓단이 짧아집니다 (build_leg)
    if name == "Hair":
        return ("base", "hair")  # 머리카락은 고른 머리 모양마다 다른 조각입니다
    if name == "HeadSkin":
        return ("base",)
    if name == "Neck" or name.endswith("_Skin"):
        return ()
    if name in ("Ribbon", "Tie", "Buttons"):
        return ("base", "top")
    if name.startswith("Scarf"):
        return ("scarf", "top")  # 상의가 두꺼우면(패딩) 목도리 자락이 그만큼 앞으로 나옵니다
    if name.endswith("_Hand") or "_Glove" in name:
        return ("gloves",)
    if "_Shoe" in name:
        return ("shoes",)
    if name == "Bottom" or name.endswith(("_Bottom", "_Sock")):
        return ("bottom",)
    if name.startswith("Top") or name == "Collar" or name.endswith(("_Sleeve", "_Band", "_Fur")):
        return ("top",)
    raise ValueError(f"꼬리표를 모르는 조각: {name}")


def build_kit(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kit_material = make_material("Chibi", image=make_face_atlas())
    seen = set()
    kept = []
    count = 0

    def keep(obj, values, outfit, graph):
        """만든 캐릭터의 조각 하나를 꼬리표를 붙여 묶음에 넣습니다 (같은 조각이 이미 있으면 건너뜁니다)"""
        when = ";".join(f"{d}={values[d]}" for d in depends_on(obj.name, outfit))
        key = (obj.name, when)
        if key in seen:
            return
        seen.add(key)
        # 두께 같은 꾸밈을 실제 모양으로 굳히고, 자리·회전도 모양에 구워 넣습니다
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
        mesh.transform(obj.matrix_world)
        if obj.name != "HeadSkin":
            layer = mesh.uv_layers[0] if mesh.uv_layers else mesh.uv_layers.new(name="UVMap")
            for item in layer.data:
                item.uv = UV_WHITE
        tag = "#ffffff" if obj.name == "HeadSkin" else obj.data.materials[0]["tag"]
        mesh.materials.clear()
        mesh.materials.append(kit_material)
        piece = bpy.data.objects.new(f"{obj.name}@{when}"[:60], mesh)
        piece["kit"] = 1
        piece["when"] = when
        piece["color"] = tag
        piece["limb"] = LIMBS.get(obj.name[:4], 0)
        kept.append(piece)

    for kind in ("girl", "boy"):
        HAIR[kind] = APP_HAIRS[kind][0]  # 옷 조각은 기본 머리로 만듭니다
        for top in CATALOG["top"]:
            for scarf in CATALOG["scarf"]:
                # 장갑은 돌아가며 한 번씩만 만들어지면 됩니다.
                # 하의 × 신발은 9가지 짝이 모두 한 번씩 나오게 합니다 (긴바지 자락이 신발에 따라 달라서)
                outfit = dict(
                    top=top, scarf=scarf,
                    bottom=CATALOG["bottom"][count % 3],
                    gloves=CATALOG["gloves"][count % 3],
                    shoes=CATALOG["shoes"][(count // 3) % 3],
                )
                count += 1
                build_character(kind, outfit)
                bpy.context.view_layer.update()
                graph = bpy.context.evaluated_depsgraph_get()
                values = {"base": kind, "hair": HAIR[kind], **outfit}
                fresh = [o for o in bpy.data.objects if not o.get("kit")]
                for obj in fresh:
                    if obj.type == "MESH":
                        keep(obj, values, outfit, graph)
                for obj in fresh:
                    bpy.data.objects.remove(obj, do_unlink=True)
        # 기본이 아닌 머리(똥머리·단발 등): 머리카락 조각만 더 넣습니다 (얼굴·옷은 머리와 상관없이 같습니다)
        for style in APP_HAIRS[kind][1:]:
            HAIR[kind] = style
            build_character(kind)
            bpy.context.view_layer.update()
            graph = bpy.context.evaluated_depsgraph_get()
            fresh = [o for o in bpy.data.objects if not o.get("kit")]
            for obj in fresh:
                if obj.name == "Hair":
                    keep(obj, {"base": kind, "hair": style}, None, graph)
            for obj in fresh:
                bpy.data.objects.remove(obj, do_unlink=True)
        HAIR[kind] = APP_HAIRS[kind][0]
    for piece in kept:
        bpy.context.collection.objects.link(piece)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_extras=True)
    tris = sum(len(p.data.loop_triangles) or sum(len(f.vertices) - 2 for f in p.data.polygons) for p in kept)
    print(f"저장: {path} ({os.path.getsize(path) / 1024:.0f} KB, 조각 {len(kept)}개, 세모 {tris}개)")


# ---- 옷 카드 그림 (--thumbs) --------------------------------------------------
def build_thumbs(folder):
    """꾸미기 창의 옷 카드용 그림: 캐릭터를 만든 뒤 그 부위의 조각만 남기고 투명 바탕으로 찍습니다"""
    os.makedirs(folder, exist_ok=True)
    for part, items in CATALOG.items():
        for item in items:
            if item == "none":
                continue
            for color in COLORS:
                bpy.ops.wm.read_factory_settings(use_empty=True)
                build_character("girl", {part: item, part + "_color": color})
                for obj in list(bpy.data.objects):
                    if obj.type != "MESH":
                        continue
                    keep = part in depends_on(obj.name) and not obj.name.endswith("_Sock")
                    if part == "gloves" and not obj.name.startswith("ArmL"):
                        keep = False  # 장갑은 한 짝만 크게 보여 줍니다
                    if not keep:
                        bpy.data.objects.remove(obj, do_unlink=True)
                bpy.context.view_layer.update()
                # 남은 조각을 모두 감싸는 상자를 구해, 그 가운데를 보고 꽉 차게 찍습니다
                points = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == "MESH" for c in o.bound_box]
                low = Vector([min(p[i] for p in points) for i in range(3)])
                high = Vector([max(p[i] for p in points) for i in range(3)])
                scene = bpy.context.scene
                scene.render.film_transparent = True
                render_previews(
                    os.path.join(folder, f"{part}_{item}_{color}"),
                    views=("quarter",),
                    size=(192, 192),
                    target=(low + high) / 2,
                    ortho=max(high - low) * 1.1,
                )


def build_hair_thumbs(folder):
    """
    꾸미기 창의 머리 카드용 그림: 머리카락 조각만 남기고 비스듬히 찍습니다. 파일 이름은 hair_모양_색.png
    (12.2 사용자 요청: 얼굴까지 찍으면 머리만 둥둥 떠 있어 무서워 보여서 머리카락만 보여 줍니다)
    """
    os.makedirs(folder, exist_ok=True)
    for kind, styles in APP_HAIRS.items():
        for style in styles:
            for color in HAIR_COLORS:
                HAIR[kind] = style
                bpy.ops.wm.read_factory_settings(use_empty=True)
                build_character(kind, {"hair_color": color})
                for obj in list(bpy.data.objects):
                    if obj.type == "MESH" and obj.name != "Hair":
                        bpy.data.objects.remove(obj, do_unlink=True)
                bpy.context.view_layer.update()
                points = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == "MESH" for c in o.bound_box]
                low = Vector([min(p[i] for p in points) for i in range(3)])
                high = Vector([max(p[i] for p in points) for i in range(3)])
                bpy.context.scene.render.film_transparent = True
                render_previews(
                    os.path.join(folder, f"hair_{style}_{color}"),
                    views=("quarter",),
                    size=(192, 192),
                    target=(low + high) / 2,
                    ortho=max(high - low) * 1.22,
                )
        HAIR[kind] = styles[0]


# ---- 지붕 위 엘프 한 쌍 (--elf) ------------------------------------------------
# 12.4 사용자 피드백: 집 업그레이드 3단계의 지붕 위 산타가 기괴함 → 뜨개 인형 같은 쌍둥이 엘프가 지붕에 걸터앉은 모습으로.
# 주민 캐릭터와 같은 몸(build_character)에 엘프 옷(고깔 모자·뾰족 귀·줄무늬 옷·말린 신발)을 더하고,
# 앉은 자세로 굽혀 여자·남자 둘을 나란히 한 파일(elf_pair.glb)에 담습니다.
# 💡 앱(components/village/elfPair.ts)은 조각마다 붙은 꼬리표를 읽습니다
#   color : "#rrggbb" 조각 색 (얼굴 그림 조각은 "#ffffff")
#   move  : "" 고정 / "leg" 다리 흔들기 / "wave" 손 흔들기
#   pivot : 움직일 때의 회전축 자리 [x, y, z] (앱 좌표: 위가 +Y, 앞이 +Z)
# 모습 (12.4 사용자 선택 A): 빨간 모자·빨강 줄무늬 윗옷·초록 원피스/반바지, 남자가 손을 흔듦
#   (시안 B 서로 기대기·C 초록 모자는 고르지 않아 지움)
ELF_LOOK = dict(hat="#c9302c", top="red", bottom="green", collar="#3f7f62", stocking="#c9302c", shoe="#c9302c")
ELF_WHITE = "#fbf3e4"  # 모자 털·방울·줄무늬 흰색
ELF_BELL = "#f0c24a"  # 신발 끝 방울
ELF_GAP = 0.33  # 가운데에서 한 명까지 거리 (머리끼리 겹치지 않게)
ELF_SEAT = 0.165  # 앉았을 때 엉덩이 바닥 높이 → 0으로 내려, 앱에서 처마 윗면에 맞춥니다
ELF_LEG_BEND = math.radians(60)  # 다리를 앞으로 굽힌 각도 (비탈 아래로 늘어뜨림)


def elf_mat(name, hex_color, rough=0.85):
    mat = make_material(name, hex_color, rough=rough)
    mat["tag"] = hex_color
    return mat


def mat_hex(mat):
    """재질 색 → '#rrggbb' (화면 색). 얼굴 그림 재질이면 흰색"""
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf is None or bsdf.inputs["Base Color"].is_linked:
        return "#ffffff"
    lin = bsdf.inputs["Base Color"].default_value[:3]
    c = [12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055 for v in lin]
    return "#" + "".join(f"{round(max(0, min(1, v)) * 255):02x}" for v in c)


def build_elf(kind):
    """엘프 한 명: 주민 몸 + 엘프 옷. 반환: 이 엘프의 뿌리 노드"""
    colors = ELF_LOOK
    before = set(bpy.data.objects)
    build_character(kind, dict(top="sweater", top_color=colors["top"], bottom="skirt" if kind == "girl" else "shorts",
                               bottom_color=colors["bottom"], gloves="none", scarf="none", shoes="loafer"))
    new = set(bpy.data.objects) - before
    by_name = {o.name: o for o in new}
    head, root = by_name["Head"], by_name["Chibi"]
    white, hat_mat = elf_mat("ElfWhite", ELF_WHITE), elf_mat("ElfHat", colors["hat"])

    # 고깔 모자: 머리를 덮는 원뿔. 위로 갈수록 가늘어지고 끝이 뒤·옆으로 휘어 늘어집니다
    bm = bmesh.new()
    base_z, tip_z = HEAD_Z + 0.2, HEAD_Z + 0.72
    profile = [(0.245 * (1 - t) ** 1.15 + 0.012, base_z + (tip_z - base_z) * t) for t in np.linspace(0, 1, 14)]
    add_lathe(bm, profile, seg=24, sy=0.95, cap_top=False)
    for v in bm.verts:
        t = max(0.0, (v.co.z - base_z - 0.12) / (tip_z - base_z))
        v.co.x -= 0.42 * t * t  # 옆으로 휨 (엘프 모자는 산타 모자보다 길고 많이 휩니다)
        v.co.y += 0.1 * t * t  # 뒤로 휨
        v.co.z -= 0.26 * t * t  # 끝이 아래로 처짐
    finish("ElfHat", bm, hat_mat, head)
    # 흰 털 테두리 + 끝 방울
    bm = bmesh.new()
    add_ring(bm, 0.245, base_z + 0.005, 0.034, sy=0.95, seg=28)
    tip = profile[-1]
    t = 1 - 0.12 / (tip_z - base_z)
    add_ellipsoid(bm, (-0.42 * t * t - 0.012, 0.1 * t * t, tip[1] - 0.26 * t * t - 0.012), (0.045, 0.045, 0.045), seg=12, rings=8)
    finish("ElfHatFur", bm, white, head)

    # 뾰족 귀: 머리 옆으로 비스듬히 솟은 길쭉한 잎 모양 (머리카락 밖으로 끝이 나옴)
    bm = bmesh.new()
    for sgn in (-1, 1):
        verts = add_ellipsoid(bm, (0, 0, 0), (0.022, 0.03, 0.085), seg=12, rings=10)
        tilt = Matrix.Rotation(sgn * math.radians(48), 4, "Y")
        move = Matrix.Translation((sgn * (RX * 1.08 + 0.035), 0.03, HEAD_Z + 0.02))
        bmesh.ops.transform(bm, matrix=move @ tilt, verts=verts)
    finish("ElfEars", bm, elf_mat("ElfSkin", SKIN), head)

    # 목둘레의 뾰족뾰족 잎 깃
    torso = by_name["Torso"]
    bm = bmesh.new()
    add_lathe(bm, [(0.128, 0.418), (0.1, 0.44), (0.062, 0.458)], seg=48, sy=0.86,
              mod=lambda a, i: 1 + (0.22 * max(0.0, tri(a / (2 * math.pi) * 8)) if i == 0 else 0.0), cap_bottom=False, cap_top=False)
    collar = finish("ElfCollar", bm, elf_mat("ElfCollar", colors["collar"]), torso)
    collar.modifiers.new("Thickness", "SOLIDIFY").thickness = 0.008
    # 윗옷 아래쪽 흰 줄무늬 한 줄 더 (스웨터 가슴 띠와 함께 줄무늬 옷처럼)
    bm = bmesh.new()
    band = [(profile_radius(TOP_PROFILE, z) + 0.004, z) for z in (0.258, 0.264, 0.282, 0.288)]
    add_lathe(bm, band, seg=40, sy=TORSO_DEPTH, cap_bottom=False, cap_top=False)
    finish("ElfTopBand", bm, white, torso)
    if kind == "girl":
        # 원피스 밑단의 흰 테두리
        bm = bmesh.new()
        add_ring(bm, 0.18, 0.152, 0.012, sy=0.84, seg=48)
        finish("ElfHem", bm, white, torso)
    else:
        # 멜빵: 반바지 허리에서 어깨로 올라가는 두 줄 (작은 알을 줄지어 이어 붙임) + 단추
        bm = bmesh.new()
        strap = elf_mat("ElfStrap", COLORS[colors["bottom"]])
        for sgn in (-1, 1):
            for z in np.linspace(0.25, 0.41, 9):
                y = -(profile_radius(TOP_PROFILE, z) * TORSO_DEPTH + 0.004)
                add_ellipsoid(bm, (sgn * 0.058, y, z), (0.016, 0.006, 0.014), seg=8, rings=6)
        finish("ElfStrap", bm, strap, torso)
        bm = bmesh.new()
        for sgn in (-1, 1):
            add_ellipsoid(bm, (sgn * 0.058, -(profile_radius(TOP_PROFILE, 0.262) * TORSO_DEPTH + 0.01), 0.262), (0.011, 0.007, 0.011), seg=8, rings=6)
        finish("ElfStrapButton", bm, elf_mat("ElfBell", ELF_BELL, rough=0.4), torso)

    # 다리: 줄무늬 타이츠 + 끝이 말린 신발(기본 신발은 지움)
    stocking = elf_mat("ElfStocking", colors["stocking"])
    shoe_mat = elf_mat("ElfShoe", colors["shoe"], rough=0.6)
    bell = elf_mat("ElfBell", ELF_BELL, rough=0.4)
    for side in ("L", "R"):
        sgn = 1 if side == "L" else -1
        x = sgn * HIP[0]
        pivot = by_name[f"Leg{side}"]
        bpy.data.objects.remove(by_name[f"Leg{side}_Shoe"], do_unlink=True)
        bm = bmesh.new()
        top = 0.2 if kind == "girl" else 0.11
        for z in np.arange(0.05, top, 0.05):
            add_lathe(bm, [(0.055, z), (0.06, z + 0.004), (0.06, z + 0.02), (0.055, z + 0.024)], seg=18, cx=x, cap_bottom=False, cap_top=False)
        finish(f"Leg{side}_Stripe", bm, stocking, pivot)
        bm = bmesh.new()
        add_ellipsoid(bm, (x, -0.035, 0.03), (0.056, 0.095, 0.04), seg=16, rings=10, min_z=0.0)
        add_ellipsoid(bm, (x, -0.13, 0.055), (0.026, 0.03, 0.03), seg=10, rings=8)  # 위로 말린 앞코
        finish(f"Leg{side}_ElfShoe", bm, shoe_mat, pivot)
        bm = bmesh.new()
        add_ellipsoid(bm, (x, -0.135, 0.09), (0.017, 0.017, 0.017), seg=8, rings=6)
        finish(f"Leg{side}_Bell", bm, bell, pivot)
    return root, by_name


def pose_elf(by_name, side_x, wave):
    """앉은 자세: 다리를 앞으로 굽히고, 팔은 무릎 쪽으로. wave면 바깥쪽 팔을 들어 손을 흔들 준비"""
    for side in ("L", "R"):
        by_name[f"Leg{side}"].rotation_euler.x = -ELF_LEG_BEND
        arm = by_name[f"Arm{side}"]
        arm.rotation_euler.x = -math.radians(28)  # 손을 무릎 쪽으로
    outer = "L" if side_x > 0 else "R"  # 캐릭터의 왼쪽이 +X
    if wave:
        sgn = 1 if outer == "L" else -1
        arm = by_name[f"Arm{outer}"]
        # 바깥으로 벌린 팔을 어깨보다 조금 위까지만 들고(기본 48° + 52° = 약 100°) 살짝 앞으로 내밉니다.
        # 💡 더 높이 들면 머리가 커서 위에서 보는 카메라에서 손이 머리 뒤로 숨습니다 (12.2 감정표현·12.4 엘프 피드백 —
        #    lib/village/emotes.ts의 "안녕"과 같은 까닭. 앱에서 좌우로 흔드는 폭을 더해도 125°를 넘지 않게)
        arm.rotation_euler = (-0.4, -sgn * math.radians(52), 0)
    by_name["Chibi"].location = (side_x, 0, -ELF_SEAT)
    return outer if wave else None


def build_elf_pair(folder, preview_dir=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    elves = []
    for kind, side_x in (("girl", -ELF_GAP), ("boy", ELF_GAP)):
        before = set(bpy.data.objects)
        _, by_name = build_elf(kind)
        waving = pose_elf(by_name, side_x, kind == "boy")
        mine = set(bpy.data.objects) - before
        for o in mine:
            o.name = f"{kind}:{o.name}"
        elves.append((mine, waving))
    bpy.context.view_layer.update()
    if preview_dir:
        os.makedirs(preview_dir, exist_ok=True)
        render_previews(os.path.join(preview_dir, "elf"), views=("front", "quarter", "side"),
                        target=Vector((0, -0.05, 0.3)), ortho=1.75)

    # 앱용으로 굳히기: 모양 줄이기(Decimate) → 자리·자세를 모양에 구움 → 꼬리표
    kit_material = make_material("Elf", image=make_face_atlas())
    pieces = []
    for mine, waving in elves:
        for obj in mine:
            if obj.type != "MESH":
                continue
            short = obj.name.split(":", 1)[1].split(".")[0]
            # 지붕 위에서는 작게 보이므로 점을 줄여 가볍게 (모양은 그대로, 머리카락이 가장 촘촘해서 가장 많이 줄임)
            dec = obj.modifiers.new("Decimate", "DECIMATE")
            dec.ratio = {"Hair": 0.2, "HeadSkin": 0.5}.get(short, 0.5)
        bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        for obj in mine:
            if obj.type != "MESH":
                continue
            short = obj.name.split(":", 1)[1].split(".")[0]
            mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
            mesh.transform(obj.matrix_world)
            if short != "HeadSkin":
                layer = mesh.uv_layers[0] if mesh.uv_layers else mesh.uv_layers.new(name="UVMap")
                for item in layer.data:
                    item.uv = UV_WHITE
            # 움직이는 부위: 부모를 따라 올라가 다리(LegL/R)·흔드는 팔을 찾습니다
            move, pivot = "", (0.0, 0.0, 0.0)
            node = obj.parent
            while node is not None:
                name = node.name.split(":", 1)[1] if ":" in node.name else node.name
                if name in ("LegL", "LegR") or (waving and name == f"Arm{waving}"):
                    move = "leg" if name.startswith("Leg") else "wave"
                    p = node.matrix_world.translation
                    pivot = (p.x, p.z, -p.y)  # Blender(Z 위) → 앱(Y 위, 앞이 +Z)
                    break
                node = node.parent
            color = "#ffffff" if short == "HeadSkin" else mat_hex(obj.data.materials[0])
            mesh.materials.clear()
            mesh.materials.append(kit_material)
            piece = bpy.data.objects.new(f"Elf_{short}", mesh)
            piece["color"] = color
            piece["move"] = move
            piece["pivot"] = [round(v, 4) for v in pivot]
            pieces.append(piece)
    keep = set(pieces)
    for obj in [o for o in bpy.data.objects if o not in keep]:
        bpy.data.objects.remove(obj, do_unlink=True)
    for piece in pieces:
        bpy.context.collection.objects.link(piece)
    path = os.path.abspath(os.path.join(folder, "elf_pair.glb"))
    # 얼굴 그림은 JPEG로 (PNG보다 훨씬 작고, 작게 보여서 차이가 없음)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_extras=True, export_image_format="JPEG")
    tris = sum(sum(len(f.vertices) - 2 for f in p.data.polygons) for p in pieces)
    print(f"저장: {path} ({os.path.getsize(path) / 1024:.0f} KB, 조각 {len(pieces)}개, 세모 {tris}개)")


# ---- 실행 --------------------------------------------------------------------
if "--elf" in ARGS:
    # 지붕 위 엘프 한 쌍 (12.4) → <폴더>/elf_pair.glb
    build_elf_pair(ARGS[ARGS.index("--elf") + 1], os.path.abspath(PREVIEW_DIR) if PREVIEW_DIR else None)
elif "--blend" in ARGS:
    # 확인용 Blender 파일: 여자·남자를 나란히 세워 저장합니다 (Blender에서 직접 돌려 보는 용도, 앱 파일은 안 건드림)
    # --lineup bun,bob,long/crop,part,curly 처럼 주면 "여자 모양들/남자 모양들"을 한 줄로 모두 세웁니다
    blend_path = os.path.abspath(ARGS[ARGS.index("--blend") + 1])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if "--lineup" in ARGS:
        girl_list, boy_list = ARGS[ARGS.index("--lineup") + 1].split("/")
        lineup = [("girl", s) for s in girl_list.split(",")] + [("boy", s) for s in boy_list.split(",")]
    else:
        lineup = [("girl", HAIR["girl"]), ("boy", HAIR["boy"])]
    gap = 0.9  # 캐릭터 사이 간격
    for i, (blend_kind, blend_style) in enumerate(lineup):
        HAIR[blend_kind] = blend_style
        blend_x = (i - (len(lineup) - 1) / 2) * gap  # 가운데를 기준으로 좌우 대칭으로 늘어세웁니다
        before = set(bpy.data.objects)
        build_character(blend_kind)
        for obj in set(bpy.data.objects) - before:
            if obj.parent is None:
                obj.location.x = blend_x
                obj.name = f"Chibi_{blend_kind}_{blend_style}"
    # 파일을 열자마자 색이 보이게, 3D 화면을 "재질 미리보기"로 맞춰 둡니다
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == "VIEW_3D":
                    space.shading.type = "MATERIAL"
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print("저장:", blend_path)
elif "--hairs" in ARGS:
    # 머리 모양 시안: 모양마다 앞·비스듬히·옆·뒤 모습을 뽑습니다
    hair_dir = os.path.abspath(ARGS[ARGS.index("--hairs") + 1])
    os.makedirs(hair_dir, exist_ok=True)
    for hair_kind, hair_styles in HAIR_STYLES.items():
        for hair_style in hair_styles:
            if "--only" in ARGS and hair_style not in ARGS[ARGS.index("--only") + 1].split(","):
                continue  # --only wavy,spiky 처럼 주면 그 모양만 뽑습니다
            HAIR[hair_kind] = hair_style
            bpy.ops.wm.read_factory_settings(use_empty=True)
            build_character(hair_kind)
            render_previews(os.path.join(hair_dir, f"{hair_kind}_{hair_style}"))
elif "--hair-thumbs" in ARGS:
    build_hair_thumbs(os.path.abspath(ARGS[ARGS.index("--hair-thumbs") + 1]))
elif THUMB_DIR:
    build_thumbs(os.path.abspath(THUMB_DIR))
elif KIT_PATH:
    build_kit(os.path.abspath(KIT_PATH))
elif COLOR_DIR:
    # 색 시안: 모든 모양에 색을 하나씩 바꿔 입힌 그림을 뽑습니다 (모양 14개 × 색 10가지)
    os.makedirs(COLOR_DIR, exist_ok=True)
    for part, items in CATALOG.items():
        for item in items:
            if item == "none":
                continue
            for color in COLORS:
                prefix = os.path.join(COLOR_DIR, f"{part}_{item}_{color}")
                if os.path.exists(prefix + "_quarter.png"):
                    continue  # 이미 뽑은 그림은 건너뜁니다
                bpy.ops.wm.read_factory_settings(use_empty=True)
                build_character("girl", {part: item, part + "_color": color})
                render_previews(prefix, views=("quarter",))
    for i, (kind, outfit) in enumerate(COLOR_COMBOS):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build_character(kind, outfit)
        render_previews(os.path.join(COLOR_DIR, f"combo_{i}"), views=("quarter",))
elif CATALOG_DIR:
    # 디자인 시안: 부위마다 모양을 하나씩만 바꿔 입힌 그림을 뽑습니다 (모델 파일은 만들지 않습니다)
    os.makedirs(CATALOG_DIR, exist_ok=True)
    shots = [("girl", part, item) for part, items in CATALOG.items() for item in items]
    for kind, part, item in shots:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build_character(kind, {part: item})
        render_previews(os.path.join(CATALOG_DIR, f"{part}_{item}"), views=("quarter",))
    for i, (kind, outfit) in enumerate(COMBOS):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build_character(kind, outfit)
        render_previews(os.path.join(CATALOG_DIR, f"combo_{i}"), views=("quarter",))
else:
    for kind in ("girl", "boy"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build_character(kind)
        out = os.path.abspath(os.path.join(OUT_DIR, f"chibi_{kind}.glb"))
        bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=True)
        print(f"저장: {out} ({os.path.getsize(out) / 1024:.0f} KB)")
        if PREVIEW_DIR:
            os.makedirs(PREVIEW_DIR, exist_ok=True)
            render_previews(os.path.join(PREVIEW_DIR, kind))
