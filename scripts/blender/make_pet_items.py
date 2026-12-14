# Blender로 펫 크리스마스 아이템 5종을 만드는 스크립트입니다. (12.10)
#   산타 모자 · 루돌프 뿔 · 엘프 모자 · 방울 목걸이 · 산타 망토
#
# 실행 방법 (터미널):
#   /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/blender/make_pet_items.py -- public/models/handmade/pet_items.glb
#   (펫에 씌운 미리보기 그림도 함께 뽑기)
#   ... -- public/models/handmade/pet_items.glb --preview 미리보기_폴더 --pets public/models/handmade/pets.glb
#
# 결과: pet_items.glb 하나에
#   - 아이템 모양 6개: item_santa_hat · item_antlers · item_elf_hat · item_bell_collar · item_cape · item_cape_penguin
#   - 펫마다 "어디에 얼마나 크게 얹는지" 표시점(빈 물체): fit_<아이템>_<펫>  (예: fit_santa_hat_cat)
#
# 💡 가볍게 만드는 규칙 (펫과 같은 규칙, 12.10)
#  - 아이템 하나 = 덩어리 1개 + 재질 1개. 그림(텍스처)·뼈대 없이 점에 색을 칠합니다(vertex color).
#  - 모양은 아이템마다 "하나만" 만들고, 펫마다 자리·기울기·크기(fit)만 다르게 얹습니다.
#    → 앱에서 아이템 종류마다 "한 번에 그리기"(InstancedMesh)로 묶을 수 있어, 30명이 써도 그리기 명령은 아이템 종류 수만큼만 늘어납니다.
#    (망토만 펭귄 몸이 달걀 모양이라 펭귄용을 따로 하나 더 만듭니다)
#  - 삼각형은 아이템 하나에 약 200~400개 (펫 한 마리 1,350~1,570개보다 훨씬 적게).
#  - 머리 속·몸 속에 묻혀 안 보이는 면(모자 바닥, 망토 안쪽 등)은 처음부터 만들지 않습니다.
#
# 💡 실루엣 (마을 카메라는 위에서 30도로 내려다보고, 펫은 주로 뒤나 옆모습이 보입니다)
#  - 산타 모자: 짧고 넓은 빨간 원뿔 + 옆으로 늘어진 끝 + 하얀 방울 → 위·뒤에서 봐도 "산타"
#  - 엘프 모자: 길고 가는 초록 원뿔 + 뒤로 말린 끝의 금방울 + 빨간 지그재그 테 → 산타 모자와 모양으로 구별
#  - 루돌프 뿔: 바깥으로 벌어진 가지 뿔 + 빨간 머리띠 + 한쪽에 호랑가시(잎 2장·열매 3알)
#  - 방울 목걸이: 빨간 목띠 + 턱 아래 큰 금방울 + 빨간 리본
#  - 산타 망토: 등을 덮는 빨간 망토 + 하얀 털 테두리 + 검은 벨트·금 버클 → 뒤에서 봐도 "산타 옷"
#
# 부위(칸): 머리 = 산타 모자·엘프 모자·루돌프 뿔 중 하나 / 몸 = 방울 목걸이·산타 망토 중 하나 (둘이 겹치지 않게)
# 루돌프 뿔은 원래 뿔이 있는 아기 순록에게는 없습니다.
#
# 방향과 크기: 펫(make_pets.py)과 같습니다. 앞 = -Y(내보내면 앱에서 +Z), 바닥 = 0.

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT_PATH = ARGS[0] if ARGS and not ARGS[0].startswith("--") else "pet_items.glb"
PREVIEW_DIR = ARGS[ARGS.index("--preview") + 1] if "--preview" in ARGS else None
PETS_GLB = ARGS[ARGS.index("--pets") + 1] if "--pets" in ARGS else None

# 색 (펫·캐릭터와 어울리게: 빨강은 펭귄 목도리, 하양은 펭귄 배와 같은 색)
RED = "#d93a3f"
RED_DARK = "#b82c33"
FUR = "#fbfaf6"
GREEN = "#3a9a57"
LEAF = "#2f7d45"
BERRY = "#e0383e"
GOLD = "#f4c95d"
GOLD_DARK = "#c9962f"
SLIT = "#5a3a12"
BELT = "#2a2326"
ANTLER = "#94633d"
ANTLER_TIP = "#c99a66"


def linear(hex_color):
    """'#rrggbb' → Blender가 쓰는 선형 색 (RGBA)"""
    h = hex_color.lstrip("#")
    c = np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)])
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return (*lin, 1.0)


def mix(a, b, t):
    """두 색('#rrggbb') 사이 t(0~1) 지점의 선형 색"""
    ca, cb = linear(a), linear(b)
    return tuple(ca[i] * (1 - t) + cb[i] * t for i in range(4))


class Item:
    """아이템 하나를 조각(공·관·도넛·천)으로 쌓아 한 덩어리로 만드는 도구"""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.col = self.bm.verts.layers.float_color.new("Col")

    def _vert(self, co, color):
        v = self.bm.verts.new(co)
        v[self.col] = color if isinstance(color, tuple) else linear(color)
        return v

    def sphere(self, loc, radii, color, u=8, v=5, rot=(0, 0, 0), frame=None):
        """찌그러뜨린 공. frame을 주면 그 변환(회전·자리)을 씁니다"""
        verts = bmesh.ops.create_uvsphere(self.bm, u_segments=u, v_segments=v, radius=1.0)["verts"]
        m = frame if frame is not None else Matrix.LocRotScale(Vector(loc), Euler([math.radians(a) for a in rot]), None)
        c = linear(color)
        for vert in verts:
            x, y, z = vert.co
            vert.co = m @ Vector((x * radii[0], y * radii[1], z * radii[2]))
            vert[self.col] = c

    def tube(self, points, radii, colors, sides=8, cap_end=True, up=(1, 0, 0), round_end=False):
        """점들을 잇는 관 (모자 몸통·뿔·털 테두리). 점마다 반지름(숫자 또는 (가로, 세로))과 색을 줍니다.
        반지름 0인 끝점은 뾰족하게 한 점으로 모읍니다. 관의 시작은 열어 둡니다(머리 속에 묻히는 쪽)"""
        pts = [Vector(p) for p in points]
        if round_end:
            # 끝을 반구처럼 둥글게: 끝 반지름의 75% 단면 하나 + 끝점 (인형 뿔처럼 뭉툭하게)
            radii = list(radii)
            colors = list(colors) if isinstance(colors, list) else [colors] * len(pts)
            d = (pts[-1] - pts[-2]).normalized()
            r = radii[-1] if not isinstance(radii[-1], tuple) else radii[-1][0]
            pts += [pts[-1] + d * r * 0.6, pts[-1] + d * r * 0.95]
            radii += [r * 0.78, 0.0]
            colors += [colors[-1], colors[-1]]
        n = len(pts)
        tangents = []
        for i in range(n):
            if i == 0:
                t = pts[1] - pts[0]
            elif i == n - 1:
                t = pts[-1] - pts[-2]
            else:
                t = (pts[i + 1] - pts[i]).normalized() + (pts[i] - pts[i - 1]).normalized()
            tangents.append(t.normalized())
        # 관이 꼬이지 않도록 단면의 방향을 앞 단면에서 이어받습니다 (parallel transport)
        nrm = Vector(up)
        nrm = (nrm - tangents[0] * nrm.dot(tangents[0])).normalized()
        rings = []
        for i in range(n):
            if i > 0:
                nrm = tangents[i - 1].rotation_difference(tangents[i]) @ nrm
                nrm = (nrm - tangents[i] * nrm.dot(tangents[i])).normalized()
            binormal = tangents[i].cross(nrm)
            r = radii[i]
            rx, ry = (r, r) if not isinstance(r, tuple) else r
            color = colors[i] if isinstance(colors, list) else colors
            color = color if isinstance(color, tuple) else linear(color)
            if rx <= 0:
                rings.append(self._vert(pts[i], color))
                continue
            ring = []
            for k in range(sides):
                a = 2 * math.pi * k / sides
                ring.append(self._vert(pts[i] + nrm * (math.cos(a) * rx) + binormal * (math.sin(a) * ry), color))
            rings.append(ring)
        for i in range(n - 1):
            a, b = rings[i], rings[i + 1]
            if isinstance(b, list) and isinstance(a, list):
                for k in range(sides):
                    m = (k + 1) % sides
                    self.bm.faces.new((a[k], a[m], b[m], b[k]))
            elif isinstance(a, list):  # 끝이 한 점으로 모임
                for k in range(sides):
                    self.bm.faces.new((a[k], a[(k + 1) % sides], b))
        last = rings[-1]
        if cap_end and isinstance(last, list):
            tip = self._vert(pts[-1] + tangents[-1] * 0.002, last[0][self.col][:])
            for k in range(sides):
                self.bm.faces.new((last[k], last[(k + 1) % sides], tip))

    def torus(self, frame, major, minor, color, seg=14, tseg=5):
        """도넛 (털 테·목띠). major = (가로, 앞뒤) 큰 반지름, minor = (두께 바깥쪽, 두께 위아래). frame = 놓을 자리·기울기"""
        c = linear(color) if isinstance(color, str) else color
        grid = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            row = []
            for j in range(tseg):
                b = 2 * math.pi * j / tseg
                d = Vector((math.cos(a), math.sin(a), 0))
                base = Vector((math.cos(a) * major[0], math.sin(a) * major[1], 0))
                co = base + d * (minor[0] * math.cos(b)) + Vector((0, 0, minor[1] * math.sin(b)))
                row.append(self._vert(frame @ co, c))
            grid.append(row)
        for i in range(seg):
            a, b = grid[i], grid[(i + 1) % seg]
            for j in range(tseg):
                k = (j + 1) % tseg
                self.bm.faces.new((a[j], b[j], b[k], a[k]))

    def leaf(self, base, tip, side, color, width=0.016):
        """납작한 잎 한 장 (앞뒤 두 면, 삼각형 8개). side = 잎이 펼쳐지는 방향"""
        base, tip, side = Vector(base), Vector(tip), Vector(side).normalized()
        mid = (base + tip) / 2
        ridge = (tip - base).cross(side).normalized() * 0.004  # 가운데 잎맥을 살짝 접어 입체감
        c = linear(color)
        vs = [self._vert(p, c) for p in (base, mid + side * width + ridge * -0.5, tip, mid - side * width + ridge * -0.5, mid + ridge)]
        b, l, t, r, m = vs
        for face in ((b, l, m), (l, t, m), (t, r, m), (r, b, m)):
            self.bm.faces.new(face)
        vs2 = [self._vert(v.co.copy(), c) for v in vs]
        b, l, t, r, m = vs2
        for face in ((b, m, l), (l, m, t), (t, m, r), (r, m, b)):
            self.bm.faces.new(face)

    def finish(self, material):
        bmesh.ops.triangulate(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for poly in mesh.polygons:
            poly.use_smooth = True
        mesh.color_attributes.active_color = mesh.color_attributes["Col"]
        mesh.materials.append(material)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        print(f"{self.name}: 삼각형 {len(mesh.polygons)}개, 점 {len(mesh.vertices)}개")
        return obj


# ---- 아이템 5종 (자기 기준 자리: 모자는 테 가운데, 뿔은 정수리, 목걸이는 목띠 가운데) ----
def build_santa_hat(it):
    """산타 모자: 짧고 넓은 빨간 원뿔이 옆·뒤로 늘어지고, 끝에 하얀 방울. 하얀 털 테"""
    # 원뿔 몸통: 테(높이 0)에서 시작해 위로 올라가다 오른쪽 뒤로 꺾여 늘어집니다
    path = [(0, 0, -0.012), (0, 0.004, 0.06), (0.012, 0.022, 0.118), (0.044, 0.052, 0.158), (0.088, 0.078, 0.152), (0.112, 0.088, 0.124)]
    radii = [(0.094, 0.084), (0.08, 0.071), (0.055, 0.049), (0.032, 0.03), (0.017, 0.017), (0.009, 0.009)]
    shade = [mix(RED, RED, 0), mix(RED, RED, 0), mix(RED, RED, 0), mix(RED, RED_DARK, 0.35), mix(RED, RED_DARK, 0.6), mix(RED, RED_DARK, 0.7)]
    it.tube(path, radii, shade, sides=10)
    # 하얀 털 테 (머리를 감싸는 도톰한 도넛)
    it.torus(Matrix.Translation((0, 0, 0.004)), (0.097, 0.087), (0.024, 0.022), FUR, seg=16, tseg=5)
    # 끝의 하얀 방울
    it.sphere((0.118, 0.092, 0.108), (0.03, 0.03, 0.03), FUR, u=8, v=5)


def build_elf_hat(it):
    """엘프 모자: 길고 가는 초록 원뿔이 뒤로 말리고, 끝에 금방울. 빨간 지그재그 테"""
    path = [(0, 0, -0.012), (0, 0.006, 0.08), (0, 0.02, 0.16), (0, 0.05, 0.222), (0, 0.092, 0.246), (0, 0.128, 0.232), (0, 0.142, 0.204)]
    radii = [(0.088, 0.079), (0.07, 0.063), (0.046, 0.042), (0.027, 0.026), (0.016, 0.016), (0.009, 0.009), (0.005, 0.005)]
    it.tube(path, radii, [mix(GREEN, "#2e8048", t) for t in (0, 0, 0.1, 0.3, 0.5, 0.6, 0.7)], sides=10)
    # 빨간 지그재그 테: 위 테두리는 둥글고, 아래 테두리는 뾰족뾰족 (16칸 중 하나 건너 하나가 아래로 내려옴)
    seg = 16
    top, bottom, lip = [], [], []
    red = linear(RED)
    for k in range(seg):
        a = 2 * math.pi * k / seg
        d = Vector((math.cos(a), math.sin(a), 0))
        rx, ry = 0.101, 0.091
        point = Vector((math.cos(a) * rx, math.sin(a) * ry, 0))
        top.append(it._vert(point + Vector((0, 0, 0.03)), red))
        down = 0.024 if k % 2 == 0 else 0.0
        bottom.append(it._vert(point + d * 0.006 + Vector((0, 0, -0.012 - down)), red))
        # 테 윗면 안쪽 (원뿔 몸통에 닿는 곳): 위에서 볼 때 테와 원뿔 사이 틈이 보이지 않게 덮습니다
        lip.append(it._vert(Vector((math.cos(a) * 0.077, math.sin(a) * 0.069, 0.032)), red))
    for k in range(seg):
        m = (k + 1) % seg
        it.bm.faces.new((bottom[k], bottom[m], top[m], top[k]))
        it.bm.faces.new((top[k], top[m], lip[m], lip[k]))
    # 끝의 금방울 + 방울 틈
    it.sphere((0, 0.146, 0.182), (0.024, 0.024, 0.024), GOLD, u=8, v=5)
    it.sphere((0, 0.146, 0.163), (0.011, 0.011, 0.005), SLIT, u=6, v=3)


def build_antlers(it):
    """루돌프 뿔 머리띠: 빨간 머리띠 + 바깥으로 벌어진 갈색 가지 뿔 2개 + 왼쪽에 호랑가시"""
    # 머리띠: 정수리(0,0,0)에서 양옆 귀 쪽으로 내려가는 반원 (머리 단면 가로 0.145·세로 0.12를 따라 살짝 띄움)
    band = []
    for i in range(7):
        a = math.radians(-78 + 156 * i / 6)
        band.append((0.151 * math.sin(a), 0, 0.126 * math.cos(a) - 0.12))
    it.tube(band, [(0.008, 0.013)] * 7, RED, sides=5, cap_end=True, up=(0, 1, 0))
    for s in (-1, 1):
        # 인형처럼 통통하고 짧은 뿔 (12.10: 처음 것은 길고 가늘어 나뭇가지처럼 보여서 바꿈)
        # 원줄기: 머리띠에서 위로 솟다 바깥으로 벌어지고, 끝은 둥글게
        tone = lambda t: mix(ANTLER, ANTLER_TIP, t)
        it.tube([(s * 0.066, 0, -0.024), (s * 0.074, 0.004, 0.03), (s * 0.094, 0.01, 0.072), (s * 0.124, 0.016, 0.1)],
                [0.02, 0.018, 0.016, 0.014], [tone(0), tone(0.25), tone(0.55), tone(0.85)], sides=6, round_end=True)
        # 가지 1: 가운데에서 위로 (Y자)
        it.tube([(s * 0.08, 0.006, 0.046), (s * 0.072, 0.004, 0.086), (s * 0.07, 0.004, 0.112)], [0.013, 0.012, 0.011],
                [tone(0.3), tone(0.6), tone(0.9)], sides=5, round_end=True)
        # 가지 2: 아래쪽에서 바깥으로 짧게
        it.tube([(s * 0.078, 0.004, 0.022), (s * 0.108, 0.0, 0.04), (s * 0.126, -0.004, 0.044)], [0.011, 0.01, 0.0095],
                [tone(0.2), tone(0.55), tone(0.85)], sides=5, round_end=True)
    # 호랑가시: 왼쪽 뿔 뿌리에 잎 2장 + 빨간 열매 3알
    base = Vector((-0.104, -0.014, -0.036))
    it.leaf(base, base + Vector((-0.05, -0.022, 0.018)), (0.3, -0.5, 1), LEAF)
    it.leaf(base, base + Vector((0.012, -0.05, 0.02)), (1, 0.2, 0.6), LEAF)
    for off in ((0, -0.01, 0.012), (-0.014, -0.004, 0.02), (0.008, -0.018, 0.022)):
        it.sphere(base + Vector(off), (0.0095, 0.0095, 0.0095), BERRY, u=5, v=3)


def build_bell_collar(it):
    """방울 목걸이: 빨간 목띠 + 턱 아래 큰 금방울 + 목 뒤의 큰 빨간 리본 (목띠 가운데가 자기 기준 0)
    💡 마을 카메라는 주로 펫의 뒷모습을 봅니다. 앞의 방울은 뒤에서 안 보이므로, 리본을 목 뒤에 크게 달아
       뒤에서도 "꾸민 펫"으로 읽히게 합니다 (12.10 휴대폰 크기 확인 뒤 바꿈)"""
    it.torus(Matrix(), (0.096, 0.09), (0.012, 0.015), RED, seg=12, tseg=4)
    # 앞: 매듭 + 금방울 + 아래쪽 방울 틈
    front = Vector((0, -0.096, 0))
    it.sphere(front + Vector((0, -0.012, -0.006)), (0.01, 0.008, 0.01), RED_DARK, u=5, v=3)
    bell = front + Vector((0, -0.018, -0.036))
    it.sphere(bell, (0.029, 0.029, 0.029), GOLD, u=8, v=5)
    it.sphere(bell + Vector((0, -0.017, -0.014)), (0.015, 0.006, 0.0035), SLIT, u=6, v=3, rot=(40, 0, 0))
    # 뒤: 큰 리본 (고리 두 개가 위로 살짝 들리고, 꼬리 두 가닥이 아래로)
    back = Vector((0, 0.1, 0.004))
    for s in (-1, 1):
        it.sphere(back + Vector((s * 0.04, 0.008, 0.022)), (0.04, 0.013, 0.025), RED, u=8, v=4, rot=(0, -s * 32, 0))
        it.sphere(back + Vector((s * 0.018, 0.012, -0.03)), (0.011, 0.005, 0.028), RED_DARK, u=6, v=3, rot=(0, s * 20, 0))
    it.sphere(back + Vector((0, 0.014, 0.008)), (0.016, 0.012, 0.016), RED_DARK, u=6, v=4)


def cape_surface(it, ell, theta_top, theta_bottom, phi_open, rows, cols, lift, flare, hem_back=None, pole=True):
    """몸 타원체 ell=(중심, 반지름)을 덮는 망토 천. 극(정수리)에서 아래로 theta, 등(+Y)에서 옆으로 phi.
    phi_open: 앞쪽에 열어 두는 각도(도). flare: 아래로 갈수록 바깥으로 퍼지는 정도. hem_back: 등 쪽 끝단 각도(꼬리를 피해 짧게)
    돌려줌: 끝단·앞섶을 따라가는 점들 (털 테두리용)"""
    c, r = Vector(ell[0]), ell[1]
    red = linear(RED)
    phi_max = math.radians(180 - phi_open / 2)

    def point(theta, phi):
        d = Vector((math.sin(phi) * math.sin(theta), math.cos(phi) * math.sin(theta), math.cos(theta)))
        p = c + Vector((d.x * r[0], d.y * r[1], d.z * r[2]))
        nrm = Vector((d.x / r[0], d.y / r[1], d.z / r[2])).normalized()
        t = max(0.0, (theta - math.radians(55)) / max(1e-6, theta_bottom - math.radians(55)))
        out = Vector((nrm.x, nrm.y, 0)).normalized() if abs(nrm.z) < 0.999 else Vector((0, 0, 0))
        return p + nrm * lift + out * flare * t * t

    grid = []
    for i in range(rows + 1):
        row = []
        for j in range(cols + 1):
            phi = -phi_max + 2 * phi_max * j / cols
            bottom = theta_bottom
            if hem_back is not None:
                # 등 가운데(phi=0)는 짧게, 옆으로 갈수록 원래 길이로 (꼬리가 망토 밑으로 나오게)
                w = math.cos(phi / 2) ** 6
                bottom = theta_bottom * (1 - w) + hem_back * w
            theta = theta_top + (bottom - theta_top) * i / rows
            co = point(theta, phi)
            if i == rows:
                co.z -= 0.006 * (j % 2)  # 끝단 주름: 하나 건너 하나 살짝 아래로
            row.append(it._vert(co, red))
        grid.append(row)
    if pole:
        top = it._vert(point(0.0, 0.0), red)
        for j in range(cols):
            it.bm.faces.new((top, grid[0][j + 1], grid[0][j]))
    for i in range(rows):
        for j in range(cols):
            it.bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
    # 털 테두리 길: 왼쪽 앞섶을 따라 내려와 → 끝단 → 오른쪽 앞섶을 따라 올라감
    trim = [grid[i][0].co.copy() for i in range(0 if not pole else 0, rows)]
    trim += [grid[rows][j].co.copy() for j in range(cols + 1)]
    trim += [grid[i][cols].co.copy() for i in range(rows - 1, -1, -1)]
    return trim, grid


def trim_tube(it, trim, push, radius):
    """망토 가장자리를 따라 하얀 털 테두리 (살짝 바깥으로 밀어 천 위에 얹힘)"""
    pts = []
    for p in trim:
        pts.append(p + push(p))
    it.tube(pts, [radius] * len(pts), FUR, sides=5, cap_end=True)


def build_cape(it):
    """산타 망토 (강아지·고양이·토끼·순록 공통 몸): 등을 덮는 빨간 망토 + 하얀 털 테두리 + 검은 벨트·금 버클"""
    body = ((0, 0.085, 0.105), (0.095, 0.12, 0.078))
    trim, grid = cape_surface(it, body, math.radians(30), math.radians(100), 70, rows=3, cols=12, lift=0.012, flare=0.016,
                              hem_back=math.radians(72))
    c = Vector(body[0])

    def push(p):
        d = Vector((p.x - c.x, p.y - c.y, 0))
        return d.normalized() * 0.006 if d.length > 1e-6 else Vector((0, 0, 0))

    trim_tube(it, trim, push, 0.0135)
    # 검은 벨트: 등 한가운데를 가로질러 옆구리까지 (몸 단면을 따라, 망토 위에 살짝 띄움)
    belt = []
    for i in range(7):
        a = math.radians(-80 + 160 * i / 6)  # 위(0)에서 옆으로
        theta = abs(a)
        side = 1 if a >= 0 else -1
        d = Vector((side * math.sin(theta), 0, math.cos(theta)))
        p = Vector((c.x + d.x * (0.095 + 0.017), 0.1, c.z + d.z * (0.078 + 0.017)))
        belt.append(p)
    it.tube(belt, [(0.004, 0.013)] * 7, BELT, sides=4, cap_end=True, up=(0, 0, 1))
    # 금 버클: 벨트 위 등 한가운데
    buckle = Vector((0, 0.1, c.z + 0.078 + 0.021))
    it.torus(Matrix.Translation(buckle), (0.014, 0.017), (0.004, 0.003), GOLD, seg=8, tseg=3)


def build_cape_penguin(it):
    """펭귄용 산타 망토: 달걀 모양 몸의 등·옆을 덮음 (위쪽 끝은 목도리 밑으로 들어감)"""
    egg = ((0, 0.02, 0.175), (0.145, 0.13, 0.175))
    trim, grid = cape_surface(it, egg, math.radians(80), math.radians(130), 150, rows=3, cols=10, lift=0.01, flare=0.02, pole=False)
    c = Vector(egg[0])

    def push(p):
        d = Vector((p.x - c.x, p.y - c.y, 0))
        return d.normalized() * 0.006 if d.length > 1e-6 else Vector((0, 0, 0))

    # 위쪽 가장자리는 목도리 속에 숨으므로, 앞섶과 끝단만 털 테두리
    rows = len(grid) - 1
    cols = len(grid[0]) - 1
    edge = [grid[i][0].co.copy() for i in range(1, rows)] + [grid[rows][j].co.copy() for j in range(cols + 1)]
    edge += [grid[i][cols].co.copy() for i in range(rows - 1, 0, -1)]
    trim_tube(it, edge, push, 0.0135)
    # 검은 벨트 + 금 버클: 등 가운데 가로로
    belt = []
    for i in range(7):
        phi = math.radians(-70 + 140 * i / 6)
        theta = math.radians(104)
        d = Vector((math.sin(phi) * math.sin(theta), math.cos(phi) * math.sin(theta), math.cos(theta)))
        nrm = Vector((d.x / 0.145, d.y / 0.13, d.z / 0.175)).normalized()
        belt.append(c + Vector((d.x * 0.145, d.y * 0.13, d.z * 0.175)) + nrm * 0.026)
    it.tube(belt, [(0.013, 0.004)] * 7, BELT, sides=4, cap_end=True, up=(0, 0, 1))
    d = Vector((0, math.sin(math.radians(104)), math.cos(math.radians(104))))
    nrm = Vector((0, d.y / 0.13, d.z / 0.175)).normalized()
    buckle = c + Vector((0, d.y * 0.13, d.z * 0.175)) + nrm * 0.03
    frame = Matrix.Translation(buckle) @ Vector((0, 0, 1)).rotation_difference(nrm).to_matrix().to_4x4()
    it.torus(frame, (0.017, 0.014), (0.004, 0.003), GOLD, seg=8, tseg=3)


ITEMS = [
    ("item_santa_hat", build_santa_hat),
    ("item_antlers", build_antlers),
    ("item_elf_hat", build_elf_hat),
    ("item_bell_collar", build_bell_collar),
    ("item_cape", build_cape),
    ("item_cape_penguin", build_cape_penguin),
]

# ---- 펫마다 얹는 자리 (자리 x·y·z, 기울기 도 x·y·z, 크기) ----
# 머리 틀: 강아지·순록 HEAD = 중심 (0, -0.035, 0.235), 반지름 (0.15, 0.13, 0.125) → 정수리 높이 0.36
# 고양이는 귀가 위로 서 있어서 모자를 한쪽 귀에 씌웁니다 (반대쪽 귀가 삐죽 나옴)
# 토끼·순록은 귀·뿔이 위로 길어서 모자를 그 앞쪽에 앞으로 살짝 기울여 얹습니다
HAT_FIT = {
    "dog": ((0.0, -0.045, 0.322), (-6, 10, 0), 1.0),
    "cat": ((-0.068, -0.03, 0.318), (-4, -22, 0), 0.92),
    "rabbit": ((0.012, -0.085, 0.31), (26, 10, 0), 0.8),
    "penguin": ((0.0, 0.01, 0.305), (-6, 10, 0), 0.94),
    "reindeer": ((0.0, -0.082, 0.312), (24, 8, 0), 0.8),
}
FITS = {
    "santa_hat": HAT_FIT,
    "elf_hat": HAT_FIT,
    "antlers": {
        "dog": ((0.0, 0.0, 0.352), (-8, 0, 0), 1.0),
        "cat": ((0.0, 0.03, 0.335), (-14, 0, 0), 0.95),
        "rabbit": ((0.0, 0.05, 0.322), (-18, 0, 0), 1.0),
        "penguin": ((0.0, 0.022, 0.352), (-8, 0, 0), 0.84),
    },
    "bell_collar": {
        "dog": ((0.0, -0.012, 0.135), (20, 0, 0), 1.0),
        "cat": ((0.0, -0.012, 0.135), (20, 0, 0), 1.0),
        "rabbit": ((0.0, -0.012, 0.135), (20, 0, 0), 1.0),
        "penguin": ((0.0, 0.01, 0.19), (0, 0, 0), 1.32),
        "reindeer": ((0.0, -0.012, 0.135), (20, 0, 0), 1.0),
    },
    "cape": {pet: ((0, 0, 0), (0, 0, 0), 1.0) for pet in ("dog", "cat", "rabbit", "reindeer")},
    "cape_penguin": {"penguin": ((0, 0, 0), (0, 0, 0), 1.0)},
}
PET_ORDER = ["dog", "cat", "rabbit", "penguin", "reindeer"]


def fit_matrix(fit):
    loc, rot, scale = fit
    return Matrix.LocRotScale(Vector(loc), Euler([math.radians(a) for a in rot]), Vector((scale, scale, scale)))


def make_material():
    """아이템이 함께 쓰는 재질 하나: 점에 칠한 색 그대로, 펫과 같은 무광"""
    mat = bpy.data.materials.new("PetItem")
    mat.use_nodes = True
    mat.use_backface_culling = True
    nodes = mat.node_tree.nodes
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.85
    attr = nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Col"
    mat.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


# ---- 미리보기 그림 -----------------------------------------------------------
def setup_render(size):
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
    bpy.context.collection.objects.link(cam)
    scene.camera = cam
    return scene, sun, cam


def shoot(scene, sun, cam, path, target, deg, ortho, size, tilt=0.12):
    """deg: 0 = 정면, 180 = 뒤. tilt: 위에서 내려다보는 정도"""
    a = math.radians(deg)
    direction = Vector((math.sin(a), -math.cos(a), tilt)).normalized()
    cam.data.ortho_scale = ortho
    cam.location = target + direction * 4
    cam.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
    light_dir = Vector((math.sin(a - 0.6), -math.cos(a - 0.6), 0.9)).normalized()
    sun.rotation_euler = light_dir.to_track_quat("Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def render_previews(items, folder):
    os.makedirs(folder, exist_ok=True)
    scene, sun, cam = setup_render((600, 600))
    # 1) 아이템만 한 줄로
    gap = 0.42
    for i, obj in enumerate(items.values()):
        obj.location = ((i - (len(items) - 1) / 2) * gap, 0, 0.0)
    shoot(scene, sun, cam, os.path.join(folder, "items.png"), Vector((0, 0, 0.1)), 30, 2.7, (1800, 560), tilt=0.35)
    for obj in items.values():
        obj.hide_render = True
    # 2) 펫에 씌운 모습: 아이템마다 펫 5마리 (앞에서 비스듬히 / 마을 카메라처럼 뒤에서 30도 내려다봄)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(PETS_GLB))
    pets = {name: bpy.data.objects[f"pet_{name}"] for name in PET_ORDER}
    for i, name in enumerate(PET_ORDER):
        pets[name].location = ((i - 2) * 0.5, 0, 0)
    placed = []
    for key, fits in FITS.items():
        mesh = items[f"item_{key}"].data
        for pet, fit in fits.items():
            o = bpy.data.objects.new(f"wear_{key}_{pet}", mesh)
            bpy.context.collection.objects.link(o)
            o.matrix_world = Matrix.Translation(pets[pet].location) @ fit_matrix(fit)
            o.hide_render = True
            placed.append((key, pet, o))
    groups = [("santa_hat",), ("antlers",), ("elf_hat",), ("bell_collar",), ("cape", "cape_penguin")]
    for group in groups:
        for key, pet, o in placed:
            o.hide_render = key not in group
        tag = group[0]
        shoot(scene, sun, cam, os.path.join(folder, f"{tag}_front.png"), Vector((0, 0, 0.24)), 28, 2.75, (2000, 620), tilt=0.25)
        shoot(scene, sun, cam, os.path.join(folder, f"{tag}_back.png"), Vector((0, 0, 0.24)), 205, 2.75, (2000, 620), tilt=0.62)
        shoot(scene, sun, cam, os.path.join(folder, f"{tag}_side.png"), Vector((0, 0, 0.24)), 62, 2.75, (2000, 620), tilt=0.4)


# ---- 실행 --------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
material = make_material()
items = {}
for name, build in ITEMS:
    it = Item(name)
    build(it)
    items[name] = it.finish(material)

# 펫마다 얹는 자리 표시점 (빈 물체). 앱은 이 자리·기울기·크기를 읽어 아이템을 펫에 얹습니다
fit_objs = []
for key, fits in FITS.items():
    for pet, fit in fits.items():
        empty = bpy.data.objects.new(f"fit_{key}_{pet}", None)
        bpy.context.collection.objects.link(empty)
        empty.matrix_world = fit_matrix(fit)
        fit_objs.append(empty)

out = os.path.abspath(OUT_PATH)
os.makedirs(os.path.dirname(out), exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
for obj in list(items.values()) + fit_objs:
    obj.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
    export_texcoords=False, export_vertex_color="ACTIVE",
)
print(f"저장: {out} ({os.path.getsize(out) / 1024:.0f} KB)")

if PREVIEW_DIR:
    for obj in fit_objs:
        bpy.data.objects.remove(obj, do_unlink=True)
    render_previews(items, os.path.abspath(PREVIEW_DIR))
