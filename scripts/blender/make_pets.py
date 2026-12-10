# Blender로 펫 5종(강아지·고양이·토끼·펭귄·아기 순록)을 만드는 스크립트입니다. (12.10)
#
# 실행 방법 (터미널):
#   /Applications/Blender.app/Contents/MacOS/Blender --background --python scripts/blender/make_pets.py -- public/models/handmade/pets.glb
#   (미리보기 그림도 함께 뽑기. --chibi를 주면 캐릭터를 옆에 세워 크기를 비교합니다)
#   ... -- public/models/handmade/pets.glb --preview 미리보기_폴더 --chibi chibi_girl.glb
#
# 결과: pets.glb 하나에 pet_dog·pet_cat·pet_rabbit·pet_penguin·pet_reindeer 다섯 덩어리가 들어 있습니다.
#
# 💡 가볍게 만드는 규칙 (최우선, 12.10 측정 결과 기준)
#  - 펫 한 마리 = 덩어리 1개 + 재질 1개. 그림(텍스처)도 뼈대도 없습니다.
#    색은 점마다 칠해 두었기 때문에(vertex color), 앱에서 같은 종류의 펫을 "한 번에 그리기"(InstancedMesh)로 묶을 수 있습니다.
#  - 삼각형은 한 마리에 1,500개 이하 (캐릭터 한 명의 약 1/10). 공을 나누는 칸 수(SEG)를 부위 크기에 맞춰 줄였습니다.
#  - 다른 부위 속에 완전히 묻혀 안 보이는 면(예: 머리 속에 박힌 눈 뒷면, 몸 속에 박힌 다리 윗부분)은 지웁니다.
#  - 얼굴(눈·반짝임·볼터치)도 그림이 아니라 납작한 작은 공을 머리 겉면에 붙여 만듭니다.
#    캐릭터와 같은 "까만 타원 눈 + 반짝임 하나 + 볼터치" 얼굴입니다.
#
# 방향과 크기: 캐릭터(make_chibi.py)와 같습니다. 앞 = -Y(내보내면 앱에서 +Z), 바닥 = 0,
#   캐릭터 키 0.92 기준으로 펫은 0.36~0.55 (캐릭터의 약 40~60%). 앱에서는 캐릭터와 같은 배율(CHIBI_SCALE)로 키웁니다.

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

# ---- 옵션 읽기 ("--" 뒤에 오는 값들) ---------------------------------------
ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT_PATH = ARGS[0] if ARGS and not ARGS[0].startswith("--") else "pets.glb"
PREVIEW_DIR = ARGS[ARGS.index("--preview") + 1] if "--preview" in ARGS else None
CHIBI_GLB = ARGS[ARGS.index("--chibi") + 1] if "--chibi" in ARGS else None
# --thumbs 폴더: 꾸미기 창의 펫 카드 그림(투명 바탕 192×192 PNG, pet_dog.png 등)을 찍습니다 (12.10)
THUMB_DIR = ARGS[ARGS.index("--thumbs") + 1] if "--thumbs" in ARGS else None

# 공을 나누는 칸 수 (가로, 세로). 삼각형 수 = 2 × 가로 × (세로 - 1)
# 💡 휴대폰에서 펫은 손바닥만 하게 보이므로 이 정도로도 매끈해 보입니다
SEG = {
    # 12.10 결정: 휴대폰 크기에서 칸을 늘린 버전(한 마리 약 2,400개)과 차이가 안 보여서 가벼운 쪽으로 정함.
    #  눈·볼처럼 겉면에 붙는 납작한 부위는 극을 앞으로 돌려(blob의 front, decal) 적은 칸으로도 테두리가 둥급니다
    "head": (16, 10),  # 288개: 가장 크게 보이는 머리
    "body": (12, 7),  # 144개
    "mid": (12, 7),  # 144개: 주둥이
    "ear": (10, 6),  # 100개: 귀
    "eye": (12, 4),  # 72개 (뒤쪽 절반은 머리 속이라 지워짐)
    "small": (8, 6),  # 80개: 코·꼬리
    "leg": (8, 5),  # 64개: 다리·꼬리·가슴 털 (몸 속에 묻힌 부분은 지워짐)
    "flat": (8, 4),  # 48개: 귀 속
    "tiny": (8, 4),  # 48개
    "dot": (10, 3),  # 40개: 반짝임·볼터치·줄무늬 (뒤쪽 절반은 지워짐)
}
INK = "#231c1a"  # 눈 색 (캐릭터 눈과 같은 진한 고동색)
BLUSH = "#f7a5a0"  # 볼터치 (캐릭터 #f79c98보다 살짝 연하게: 털 위에서 스티커처럼 튀지 않게)


def linear(hex_color):
    """'#rrggbb' → Blender가 쓰는 선형 색 (RGBA)"""
    h = hex_color.lstrip("#")
    c = np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)])
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return (*lin, 1.0)


class Pet:
    """펫 한 마리를 부위(찌그러뜨린 공)별로 쌓아 한 덩어리로 만드는 도구"""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.col = self.bm.verts.layers.float_color.new("Col")
        # 걷기용 표시 (12.10): 다리 점마다 "어느 다리 묶음인지"(+1·-1, 몸은 0)와 골반(회전축) 자리.
        # 앱의 그래픽 칩이 이 값으로 다리만 앞뒤로 흔듭니다 (components/village/Pets.tsx)
        self.leg_side = self.bm.verts.layers.float.new("leg_side")
        self.leg_y = self.bm.verts.layers.float.new("leg_y")
        self.leg_z = self.bm.verts.layers.float.new("leg_z")
        self.pieces = []  # {"verts": [...], "inv": 속 들여다보기용 역행렬(단단한 부위만)}

    def blob(self, loc, radii, color, seg="mid", rot=(0, 0, 0), taper=0.0, floor=None, solid=False, frame=None, front=False, leg=None):
        """찌그러뜨린 공 하나.
        rot   : 도 단위 회전 (X, Y, Z)
        taper : 0~1. 공의 위쪽(자기 기준 +Z)으로 갈수록 가늘게 → 귀·부리·뿔처럼 끝이 좁아짐
        floor : 이 높이 아래는 평평하게 눌러 바닥에 딱 붙게 (발)
        solid : 다른 부위가 이 안에 묻혔는지 검사할 때 쓰는 "속이 꽉 찬 부위"인지 (머리·몸)
        frame : 회전·자리 대신 직접 준 변환 (머리 겉면에 붙이는 눈 등)
        leg   : 다리라면 (묶음 +1/-1, 골반 자리(x, y, z)). 대각선 다리끼리 같은 묶음이라 함께 움직입니다
                꼬리라면 (2, 꼬리 뿌리 자리). 앱에서 뿌리를 축으로 좌우로 흔듭니다 (12.10)
        front : 공의 꼭짓점(극)이 앞(-Y)을 향하게 돌립니다 (코·볼 털처럼 정면에서 보는 부위)
                💡 공은 극에서 극으로 잇는 세로줄로 만들어져서, 극이 위를 향하면 정면 테두리가 세로 칸 수로 정해져 각져 보입니다.
                   극을 앞으로 돌리면 정면 테두리가 둘레 칸 수로 그려져 동그래집니다 (삼각형 수는 같음)"""
        u, v = SEG[seg]
        verts = bmesh.ops.create_uvsphere(self.bm, u_segments=u, v_segments=v, radius=1.0)["verts"]
        m = frame if frame is not None else Matrix.LocRotScale(Vector(loc), Euler([math.radians(a) for a in rot]), None)
        if front:
            m = m @ Matrix.Rotation(math.radians(90), 4, "X")
            radii = (radii[0], radii[2], radii[1])
        color = linear(color)
        for vert in verts:
            x, y, z = vert.co
            if taper:
                k = 1 - taper * (z + 1) / 2
                x, y = x * k, y * k
            vert.co = m @ Vector((x * radii[0], y * radii[1], z * radii[2]))
            if floor is not None:
                vert.co.z = max(vert.co.z, floor)
            vert[self.col] = color
            if leg is not None:
                vert[self.leg_side] = leg[0]
                vert[self.leg_y] = leg[1][1]
                vert[self.leg_z] = leg[1][2]
        piece = {"verts": verts}
        if solid and not taper:
            piece["inv"] = (m @ Matrix.Diagonal((*radii, 1.0))).inverted()
        self.pieces.append(piece)
        return m

    def child(self, m, offset):
        """부모 부위(m)의 자기 기준 좌표 offset이 전체에서 어디인지"""
        return m @ Vector(offset)

    def ring(self, center, radii, tube, color, seg=16, tseg=6):
        """도넛 모양 (목도리). radii = 가로·앞뒤 반지름, tube = (두께 가로, 두께 세로)"""
        color = linear(color)
        grid = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            row = []
            for j in range(tseg):
                b = 2 * math.pi * j / tseg
                r = 1 + tube[0] * math.cos(b) / max(radii)
                vert = self.bm.verts.new((center[0] + math.cos(a) * radii[0] * r, center[1] + math.sin(a) * radii[1] * r, center[2] + tube[1] * math.sin(b)))
                vert[self.col] = color
                row.append(vert)
            grid.append(row)
        for i in range(seg):
            for j in range(tseg):
                a, b = grid[i], grid[(i + 1) % seg]
                self.bm.faces.new((a[j], b[j], b[(j + 1) % tseg], a[(j + 1) % tseg]))
        self.pieces.append({"verts": [v for row in grid for v in row]})

    def surface(self, ell, yaw, pitch, lift=0.0):
        """타원체 ell=(중심, 반지름) 겉면 위의 점과 바깥 방향. yaw: 정면에서 옆(+X)으로, pitch: 위로 (라디안)"""
        c, r = ell
        d = (math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch))
        point = Vector([c[i] + d[i] * r[i] for i in range(3)])
        normal = Vector([d[i] / r[i] for i in range(3)]).normalized()
        return point + normal * lift, normal

    def patch(self, ell, yaw0, pitch0, half, color, lift=0.004, seg=20, rings=4):
        """타원체 겉면을 그대로 따라 덮는 얇은 천 조각 (펭귄의 하얀 얼굴·배).
        yaw0·pitch0 = 조각 가운데 각도, half = (가로, 세로) 반폭 각도 (라디안)
        💡 하얀 공을 남색 공에 겹쳐 박으면, 두 겉면이 스치는 곳에서 조각 모서리가 번갈아 튀어나와 경계가 들쭉날쭉해집니다.
           겉면을 따라 살짝(lift) 띄운 천을 덮으면 경계가 조각의 테두리 그대로 매끈한 곡선이 됩니다"""
        color = linear(color)
        bm = self.bm

        def vert(t, a):
            point, _ = self.surface(ell, yaw0 + half[0] * t * math.cos(a), pitch0 + half[1] * t * math.sin(a), lift)
            v = bm.verts.new(point)
            v[self.col] = color
            return v

        center = vert(0.0, 0.0)
        verts = [center]
        prev = None
        for i in range(1, rings + 1):
            # 바깥 줄일수록 간격을 좁혀 테두리 곡선을 촘촘하게
            t = math.sin(0.5 * math.pi * i / rings)
            ring = [vert(t, 2 * math.pi * k / seg) for k in range(seg)]
            verts += ring
            for k in range(seg):
                n = (k + 1) % seg
                if prev is None:
                    bm.faces.new((center, ring[n], ring[k]))
                else:
                    bm.faces.new((prev[k], prev[n], ring[n], ring[k]))
            prev = ring
        self.pieces.append({"verts": verts})

    def decal(self, ell, yaw, pitch, size, color, depth, lift=0.0, seg="tiny", solid=False):
        """겉면에 붙인 납작한 타원 (눈·반짝임·볼터치·무늬). size = (가로, 세로) 반지름"""
        point, n = self.surface(ell, yaw, pitch, lift)
        up = Vector((0, 0, 1))
        z_axis = (up - n * up.dot(n)).normalized()
        x_axis = n.cross(z_axis)
        # 납작한 축(극)을 바깥 방향 n에 맞춥니다 → 정면 테두리가 둘레 칸으로 그려져 동그래짐
        rot = Matrix((x_axis, z_axis, n)).transposed().to_4x4()
        self.blob(None, (size[0], size[1], depth), color, seg, frame=Matrix.Translation(point) @ rot, solid=solid)

    def face(self, head, yaw=0.42, pitch=-0.05, size=(0.019, 0.027), blush=(0.7, -0.27), lift=0.0):
        """캐릭터와 같은 얼굴: 세로로 긴 까만 타원 눈 + 왼쪽 위 반짝임 하나 + 볼터치. lift = 겉면에서 띄울 거리 (천 조각 위)"""
        for s in (-1, 1):
            self.decal(head, s * yaw, pitch, size, INK, depth=0.010, lift=lift, seg="eye", solid=True)
            # 반짝임: 두 눈 모두 보는 사람 기준 왼쪽 위 (캐릭터 얼굴 그림과 같음)
            self.decal(head, s * yaw - 0.05, pitch + 0.075, (0.0065, 0.0075), "#ffffff", depth=0.004, lift=lift + 0.0085, seg="dot")
            if blush:
                self.decal(head, s * blush[0], blush[1], (0.021, 0.0115), BLUSH, depth=0.004, lift=lift, seg="dot")

    def legs(self, color, front_y=-0.005, back_y=0.165, x=0.058, radii=(0.034, 0.036, 0.05)):
        """짧고 뭉툭한 다리 4개 (바닥은 평평)"""
        for front, y in ((1, front_y), (-1, back_y)):
            for s in (-1, 1):
                # 골반 = 다리 윗부분 (몸 속). 앞왼쪽·뒤오른쪽이 한 묶음, 앞오른쪽·뒤왼쪽이 다른 묶음
                hip = (s * x, y, 0.045 + radii[2] * 0.9)
                self.blob((s * x, y, 0.045), radii, color, "leg", floor=0.0, leg=(s * front, hip))

    def cull_hidden(self):
        """다른 단단한 부위(머리·몸·주둥이) 속에 완전히 묻힌 면을 지웁니다 → 화면은 같고 삼각형만 줄어듦"""
        owner = {}
        for i, p in enumerate(self.pieces):
            for v in p["verts"]:
                owner[v] = i
        solids = [(i, p["inv"]) for i, p in enumerate(self.pieces) if "inv" in p]
        doomed = []
        for f in self.bm.faces:
            i = owner[f.verts[0]]
            for j, inv in solids:
                # 0.97: 겉면에 아주 가까운 면은 남겨서 이음매에 틈이 생기지 않게 합니다
                if j != i and all((inv @ v.co).length < 0.97 for v in f.verts):
                    doomed.append(f)
                    break
        bmesh.ops.delete(self.bm, geom=doomed, context="FACES")

    def finish(self, material):
        self.cull_hidden()
        bmesh.ops.triangulate(self.bm, faces=self.bm.faces)
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for poly in mesh.polygons:
            poly.use_smooth = True
        mesh.color_attributes.active_color = mesh.color_attributes["Col"]
        # 걷기용 표시 세 칸을 점 하나에 3개짜리 값 하나로 묶습니다 → 파일 안 이름 "_LEG" (앱에서 "_leg")
        # 값 = (묶음, 골반 높이, 골반 앞뒤). 내보낼 때 위가 +Y·앞이 +Z가 되므로 앱 좌표로 바꿔 둡니다 (높이 = Blender Z, 앞뒤 = -Blender Y)
        n = len(mesh.vertices)
        side, hy, hz = ([0.0] * n for _ in range(3))
        mesh.attributes["leg_side"].data.foreach_get("value", side)
        mesh.attributes["leg_z"].data.foreach_get("value", hy)
        mesh.attributes["leg_y"].data.foreach_get("value", hz)
        packed = mesh.attributes.new("_LEG", "FLOAT_VECTOR", "POINT")
        flat = []
        for i in range(n):
            flat += [side[i], hy[i], -hz[i]]
        packed.data.foreach_set("vector", flat)
        for name in ("leg_side", "leg_y", "leg_z"):
            mesh.attributes.remove(mesh.attributes[name])
        mesh.materials.append(material)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        print(f"{self.name}: 삼각형 {len(mesh.polygons)}개, 점 {len(mesh.vertices)}개")
        return obj


def TAIL(root_yz):
    """꼬리 표시: 묶음 2 + 뿌리 자리 (몸 가운데 선 위, y=뒤쪽, z=높이)"""
    return (2, (0, root_yz[0], root_yz[1]))


# 모든 펫이 같은 머리·몸 틀을 씁니다 (머리가 몸보다 큰 아기 비율)
HEAD = ((0, -0.035, 0.235), (0.15, 0.13, 0.125))
BODY = ((0, 0.085, 0.105), (0.095, 0.12, 0.078))


# ---- 펫 5종 ----------------------------------------------------------------
def build_dog(p):
    """강아지: 노릇한 털 + 크림색 주둥이·가슴 + 늘어진 갈색 귀 + 위로 말린 꼬리"""
    fur, cream, ear = "#e3a669", "#fcefdf", "#b9763f"
    p.blob(*HEAD, fur, "head", solid=True)
    p.blob(*BODY, fur, "body", solid=True)
    p.blob((0, -0.03, 0.1), (0.068, 0.05, 0.06), cream, "leg")  # 가슴 털
    p.legs(fur)
    p.blob((0, -0.138, 0.19), (0.066, 0.046, 0.046), cream, "mid", solid=True, front=True)  # 주둥이
    p.blob((0, -0.181, 0.21), (0.021, 0.013, 0.015), INK, "small", front=True)  # 코
    for s in (-1, 1):
        p.blob((s * 0.138, 0.0, 0.262), (0.03, 0.05, 0.082), ear, "ear", rot=(0, -s * 24, 0))  # 늘어진 귀 (넓고 얇게)
    p.blob((0, 0.22, 0.165), (0.026, 0.026, 0.05), fur, "leg", rot=(-40, 0, 0), leg=TAIL((0.195, 0.13)))  # 꼬리
    p.face(HEAD)


def build_cat(p):
    """고양이: 회색 털 + 이마 줄무늬 + 뾰족한 귀(속은 분홍) + 하얀 볼 털 + 위로 선 긴 꼬리"""
    fur, white, stripe, pink = "#a3a9b4", "#fbf8f4", "#737a87", "#f3a9b3"
    head = ((0, -0.035, 0.235), (0.156, 0.128, 0.122))
    p.blob(*head, fur, "head", solid=True)
    p.blob(*BODY, fur, "body", solid=True)
    p.blob((0, -0.03, 0.1), (0.066, 0.05, 0.058), white, "leg")  # 가슴 털
    p.legs(fur)
    for s in (-1, 1):
        m = p.blob((s * 0.09, -0.02, 0.35), (0.052, 0.03, 0.065), fur, "leg", rot=(0, -s * 20, 0), taper=0.85)
        p.blob(p.child(m, (0, -0.018, -0.006)), (0.032, 0.012, 0.042), pink, "tiny", rot=(0, -s * 20, 0), taper=0.85)
        p.blob((s * 0.024, -0.152, 0.19), (0.03, 0.022, 0.022), white, "leg", solid=True, front=True)  # 볼 털 (ω 모양)
    p.blob((0, -0.172, 0.209), (0.013, 0.008, 0.009), "#e98c9a", "tiny", front=True)  # 코
    for yaw, h in ((-0.14, 0.018), (0, 0.024), (0.14, 0.018)):
        p.decal(head, yaw, 0.62, (0.0085, h), stripe, depth=0.004, seg="dot")  # 이마 줄무늬
    p.blob((0, 0.215, 0.14), (0.022, 0.022, 0.075), fur, "leg", rot=(-38, 0, 0), leg=TAIL((0.195, 0.1)))  # 꼬리 아래
    p.blob((0, 0.262, 0.235), (0.022, 0.022, 0.045), stripe, "leg", rot=(-8, 0, 0), leg=TAIL((0.195, 0.1)))  # 꼬리 끝
    p.face(head, pitch=-0.08)


def build_rabbit(p):
    """토끼: 하얀 털 + 길게 선 귀(속은 분홍) + 하얀 볼 털 + 동그란 꼬리"""
    fur, pink = "#fbf8f3", "#f6b4be"
    head = ((0, -0.035, 0.235), (0.145, 0.13, 0.125))
    p.blob(*head, fur, "head", solid=True)
    p.blob(*BODY, fur, "body", solid=True)
    p.legs(fur, radii=(0.034, 0.042, 0.045))
    for s in (-1, 1):
        m = p.blob((s * 0.052, 0.005, 0.43), (0.038, 0.022, 0.12), fur, "ear", rot=(-8, s * 10, 0), taper=0.35)
        p.blob(p.child(m, (0, -0.016, -0.008)), (0.023, 0.01, 0.088), pink, "flat", rot=(-8, s * 10, 0), taper=0.35)
        p.blob((s * 0.022, -0.152, 0.192), (0.028, 0.021, 0.021), fur, "leg", solid=True, front=True)  # 볼 털
    p.blob((0, -0.17, 0.209), (0.012, 0.008, 0.009), "#ee94a3", "tiny", front=True)  # 코
    p.blob((0, 0.215, 0.12), (0.042, 0.04, 0.04), fur, "small", leg=TAIL((0.19, 0.12)))  # 동그란 꼬리
    p.face(head, pitch=-0.08)


def build_penguin(p):
    """펭귄: 몸과 머리가 하나인 달걀 모양 + 하얀 얼굴·배 + 주황 부리·발 + 빨간 목도리"""
    navy, white, orange, red = "#2f3f6b", "#fbfaf6", "#f4a641", "#d93a3f"
    egg = ((0, 0.02, 0.175), (0.145, 0.13, 0.175))
    p.blob(*egg, navy, "head", solid=True)
    # 하얀 배·얼굴: 달걀 겉면을 따라 덮은 천 조각 (12.10 피드백: 겹친 공의 경계에서 남색이 튀어나와 보임 → 교체)
    p.patch(egg, 0.0, -0.5, (0.78, 0.62), white)  # 배
    for s in (-1, 1):
        p.patch(egg, s * 0.23, 0.5, (0.45, 0.38), white)  # 얼굴 (두 장을 겹쳐 위쪽 가운데가 오목한 하트 모양)
    p.blob((0, -0.13, 0.222), (0.028, 0.02, 0.036), orange, "small", rot=(90, 0, 0), taper=0.7)  # 부리 (앞으로)
    for s in (-1, 1):
        p.blob((s * 0.142, 0.02, 0.15), (0.024, 0.05, 0.085), navy, "ear", rot=(0, -s * 22, 0))  # 날개
        # 발: 뒤꿈치를 축으로 번갈아 들어 올립니다 (뒤뚱뒤뚱은 앱에서 몸 전체를 좌우로 기울여 표현)
        p.blob((s * 0.052, -0.07, 0.012), (0.038, 0.05, 0.016), orange, "leg", rot=(0, 0, s * 12), leg=(s, (s * 0.052, -0.03, 0.012)))  # 발
    p.ring((0, 0.01, 0.19), (0.142, 0.135), (0.016, 0.017), red)  # 목도리
    p.blob((0.07, -0.123, 0.14), (0.024, 0.011, 0.042), red, "small", rot=(0, 0, 14))  # 목도리 자락
    p.face(egg, yaw=0.36, pitch=0.45, blush=(0.53, 0.29), lift=0.004)


def build_reindeer(p):
    """아기 순록: 밤색 털 + 크림색 주둥이·가슴 + 빨간 코 + 옆으로 난 귀 + 작은 뿔"""
    fur, cream, antler, nose = "#a9724b", "#f6e7d1", "#ead6aa", "#e0383e"
    p.blob(*HEAD, fur, "head", solid=True)
    p.blob(*BODY, fur, "body", solid=True)
    p.blob((0, -0.03, 0.1), (0.068, 0.05, 0.06), cream, "leg")  # 가슴 털
    p.legs(fur, radii=(0.03, 0.032, 0.055))
    p.blob((0, -0.136, 0.19), (0.07, 0.05, 0.05), cream, "ear", solid=True, front=True)  # 주둥이
    p.blob((0, -0.182, 0.212), (0.025, 0.022, 0.023), nose, "leg", front=True)  # 빨간 코
    for s in (-1, 1):
        m = p.blob((s * 0.16, 0.0, 0.285), (0.026, 0.017, 0.058), fur, "leg", rot=(0, s * 68, 0), taper=0.6)  # 귀
        p.blob(p.child(m, (0, -0.011, 0)), (0.016, 0.008, 0.04), cream, "tiny", rot=(0, s * 68, 0), taper=0.6)
        p.blob((s * 0.06, 0.02, 0.39), (0.016, 0.016, 0.066), antler, "leg", rot=(8, s * 18, 0), taper=0.3)  # 뿔 줄기
        p.blob((s * 0.095, 0.015, 0.41), (0.012, 0.012, 0.036), antler, "tiny", rot=(0, s * 62, 0), taper=0.3)  # 뿔 가지
    p.blob((0, 0.215, 0.16), (0.028, 0.024, 0.032), cream, "leg", rot=(-30, 0, 0), leg=TAIL((0.195, 0.14)))  # 꼬리
    p.face(HEAD)


PETS = [("pet_dog", build_dog), ("pet_cat", build_cat), ("pet_rabbit", build_rabbit),
        ("pet_penguin", build_penguin), ("pet_reindeer", build_reindeer)]


def make_material():
    """다섯 펫이 함께 쓰는 재질 하나: 점에 칠한 색 그대로, 캐릭터와 같은 무광"""
    mat = bpy.data.materials.new("Pet")
    mat.use_nodes = True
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


def render_previews(objs, folder):
    os.makedirs(folder, exist_ok=True)
    scene, sun, cam = setup_render((600, 600))
    # 한 마리씩: 앞·비스듬히·옆·뒤
    for obj in objs:
        for other in objs:
            other.hide_render = other is not obj
        for name, deg in (("front", 0), ("quarter", 35), ("side", 90), ("back", 160)):
            shoot(scene, sun, cam, os.path.join(folder, f"{obj.name}_{name}.png"), Vector((0, 0.04, 0.24)), deg, 0.66, (600, 600))
    # 다 함께 + 캐릭터 옆에 세워 크기 비교
    gap = 0.42
    for i, obj in enumerate(objs):
        obj.hide_render = False
        obj.location.x = (i - (len(objs) - 1) / 2) * gap + 0.25
    if CHIBI_GLB:
        bpy.ops.import_scene.gltf(filepath=os.path.abspath(CHIBI_GLB))
        for o in bpy.context.selected_objects:
            if o.parent is None:
                o.location.x = -(len(objs) - 1) / 2 * gap - 0.4
    shoot(scene, sun, cam, os.path.join(folder, "lineup.png"), Vector((-0.1, 0, 0.42)), 12, 2.75, (1800, 760), tilt=0.18)


def render_thumbs(objs, folder):
    """펫 카드 그림: 한 마리씩 비스듬히(35도) 본 모습을 투명 바탕으로, 몸이 칸에 꽉 차게 찍습니다"""
    os.makedirs(folder, exist_ok=True)
    scene, sun, cam = setup_render((192, 192))
    scene.render.film_transparent = True
    for obj in objs:
        for other in objs:
            other.hide_render = other is not obj
        points = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        low = Vector([min(p[i] for p in points) for i in range(3)])
        high = Vector([max(p[i] for p in points) for i in range(3)])
        path = os.path.join(folder, obj.name + ".png")
        shoot(scene, sun, cam, path, (low + high) / 2, 35, max(high - low) * 1.12, (192, 192), tilt=0.22)


# ---- 실행 --------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
material = make_material()
objs = []
for pet_name, build in PETS:
    pet = Pet(pet_name)
    build(pet)
    objs.append(pet.finish(material))

out = os.path.abspath(OUT_PATH)
os.makedirs(os.path.dirname(out), exist_ok=True)
for obj in objs:
    obj.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
    export_texcoords=False, export_vertex_color="ACTIVE", export_attributes=True,
)
print(f"저장: {out} ({os.path.getsize(out) / 1024:.0f} KB)")

if PREVIEW_DIR:
    render_previews(objs, os.path.abspath(PREVIEW_DIR))
if THUMB_DIR:
    render_thumbs(objs, os.path.abspath(THUMB_DIR))
