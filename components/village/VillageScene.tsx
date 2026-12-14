"use client";

// 마을의 3D 장면 전체(하늘·빛·카메라·땅·집·숲·캐릭터·장식)를 조립하는 파일입니다.

import type { TreeOrnament } from "@/lib/decor/treeOrnaments";
import { memo, Suspense, useMemo, useState, type MutableRefObject, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { Ground } from "./Ground";
import { GiantTree } from "./GiantTree";
import { House } from "./House";
import { Mailboxes, MailboxWreaths } from "./Mailbox";
import { Lamps } from "./Lamps";
import { Forest } from "./Forest";
import { Fence } from "./Fence";
import { Player } from "./Player";
import { RemotePlayers } from "./RemotePlayers";
import { Pets, type PetOwner } from "./Pets";
import { isPetKey } from "@/lib/character/pets";
import { PLAYER_OBJECT_NAME } from "./FollowCamera";
import { TapMarker } from "./TapMarker";
import { Decorations } from "./Decorations";
import { CAMERA_FOV, FollowCamera } from "./FollowCamera";
import { NameTagProjector, type NameTagData } from "./NameTag";
import { MailboxPromptProjector } from "./MailboxPrompt";
import { PlayerBubbleProjector } from "./PlayerBubble";
import { StoryCapture, type StoryCaptureFn } from "./StoryCapture";
import type { Spot } from "@/lib/village/proximity";
import { FENCE_INNER_GAP, FENCE_MARGIN, type HouseSlot } from "@/lib/village/layout";
import { createTerrain } from "@/lib/village/terrain";
import type { WalkStore } from "@/lib/village/walkStore";
import type { RemoteStore } from "@/lib/village/remoteStore";
import type { EmoteStore } from "@/lib/village/emoteStore";
import type { CharacterScreen } from "@/lib/village/emoteWheel";
import type { Point } from "@/lib/village/collision";
import { SKY_THEMES, VILLAGE_COLORS, type SkyMode } from "@/lib/village/theme";
import { ShadowFlags } from "./ShadowFlags";
import { NightContext } from "./nightContext";
import { NightAtmosphere } from "./NightAtmosphere";
import { MerryFireworks } from "./MerryFirework";
import { VillageSnow } from "./VillageSnow";
import { ChimneySmoke } from "./ChimneySmoke";
import { GuestHouseDecor } from "./GuestHouseDecor";
import { deckBaseY, deckSurfaceAt } from "@/lib/guest/houseLooks";
import type { GuestLevels } from "@/lib/guest/levels";
import { SkyEffects } from "./SkyEffects";
import { PopIn } from "./trailer/PopIn";
import type { DummyResident } from "@/lib/dummy/village";
import type { CharacterParts } from "@/types/domain";
import { hasDecor } from "@/lib/decor/decorTable";

interface VillageSceneProps {
  residents: DummyResident[];
  /** 마을 밖 편지로 바뀐 주민별 집 단계 { 사용자 번호: 1~5 } (안 B, 12.3). 없으면 모두 0단계 */
  guestLevels?: GuestLevels;
  /** 집 자리 (houseSlots 결과). residents와 같은 순서·같은 개수 */
  slots: HouseSlot[];
  /** 집이 놓인 원의 반지름 (경계·숲 위치 계산용) */
  villageRadius: number;
  /** 이름표 데이터 (글자 상자는 3D 바깥 HTML에서 그림) */
  nameTags: NameTagData[];
  /** 내가 편지를 보낸 주민 id 목록 */
  sentTo: string[];
  /** 장식 단계 (0~10) */
  level: number;
  /** 대왕 트리에 달린 장식 */
  ornaments: readonly TreeOrnament[];
  /** 장식을 눌렀을 때 (자리 번호). 없으면 누르기를 받지 않습니다 */
  onOrnamentPick?: (slot: number) => void;
  /** 캐릭터가 걸어갈 목표가 담긴 보관함 (lib/village/walkStore.ts) */
  walkStore: WalkStore;
  /** 같은 마을에 접속해 있는 다른 주민들의 자리·목표 보관함 (lib/village/remoteStore.ts). 비어 있으면 아무도 그리지 않습니다 */
  remoteStore: RemoteStore;
  /** 감정표현 보관함 (Task 029, lib/village/emoteStore.ts). 주면 나와 다른 주민의 감정표현 동작·머리 주변 효과를 보여 줍니다 */
  emoteStore?: EmoteStore;
  /** 내 캐릭터가 화면 어디에 보이는지 적어 둘 곳 (Task 029-3: 캐릭터를 누르면 감정표현 꽃잎 메뉴) */
  characterScreen?: CharacterScreen;
  /** 내 캐릭터의 꾸미기 값 */
  playerParts: CharacterParts;
  /** 다른 주민의 꾸미기 값 (주민 id → 값) */
  remoteParts: Readonly<Record<string, CharacterParts>>;
  /** 내 캐릭터가 처음 서 있을 자리. 없으면 광장 앞 기본 자리 */
  playerStart?: Point;
  /**
   * true면 3D를 계속 그리지 않고 멈춰 둡니다. (11.26 성능)
   * 편지 쓰기 창이 화면의 93%를 덮는 동안에는 뒤의 마을을 그려 봐야 보이지 않아서,
   * 그 시간과 전기를 글자 입력에 양보합니다. 창을 닫으면 다시 움직입니다.
   */
  paused: boolean;
  /** true면 카메라가 트리 전체를 보여 주는 자리로 이동 */
  treeView: boolean;
  /** true면 꾸미기 중 (12.10 E2): 카메라가 내 캐릭터 정면으로 다가가고, 캐릭터는 멈춰 카메라를 봅니다 */
  dressView?: boolean;
  /** true면 크리스마스 연출 기간(12.25 ~ 12.26)입니다: 글자 폭죽이 뜨고, 100% 마을은 트리 전체 보기에서 산타가 납니다 */
  christmas: boolean;
  /** 하늘: 아침 / 밤 */
  sky: SkyMode;
  /** 커플 마을이면 true: 우체통을 하트 모양으로 그립니다 (12.7) */
  couple?: boolean;
  onMailboxSelect: (residentId: string) => void;
  /** 우체통 자리 목록 (가까이 가면 뜨는 "편지 쓰기" 버튼용) */
  mailboxSpots: Spot[];
  /** 캐릭터 가까이의 우체통이 바뀌었을 때 (없으면 null) */
  onNearMailboxChange: (residentId: string | null) => void;
  /** true면 내 캐릭터 머리 위 말풍선(PlayerBubble.tsx)의 위치를 매 프레임 계산합니다 (12.8). 평소에는 끔 */
  playerBubble?: boolean;
  /** 땅을 눌렀을 때 (눌린 곳의 3D 좌표) */
  onGroundPointerDown: (point: { x: number; y: number; z: number }) => void;
  /**
   * 개발용 홍보 영상 촬영 모드(?shoot=)에서만 줍니다. (lib/trailer/clips.ts)
   * camera: 평소 카메라 대신 쓸 촬영용 카메라 / extra: 촬영용 효과(날아가는 편지 등).
   * 촬영 모드에서는 땅을 누른 자리 표시도 그리지 않습니다. 없으면 평소와 똑같습니다
   */
  trailer?: { camera: ReactNode; extra?: ReactNode };
  /** 스토리 이미지용 "내 집 3D 사진" 찍기 함수를 넣어 둘 곳 (12.4 스토리 이미지 A안, StoryCapture.tsx) */
  storyCaptureRef?: MutableRefObject<StoryCaptureFn | null>;
}

function VillageScene({
  residents,
  guestLevels,
  slots,
  villageRadius,
  nameTags,
  sentTo,
  level,
  ornaments,
  onOrnamentPick,
  walkStore,
  remoteStore,
  emoteStore,
  characterScreen,
  playerParts,
  remoteParts,
  playerStart,
  paused,
  treeView,
  dressView = false,
  christmas,
  sky,
  couple = false,
  onMailboxSelect,
  mailboxSpots,
  onNearMailboxChange,
  playerBubble,
  onGroundPointerDown,
  trailer,
  storyCaptureRef,
}: VillageSceneProps) {
  const theme = SKY_THEMES[sky];
  // 집 순서대로의 단계 목록 (마을 밖 편지, 안 B). 사탕 지붕 집(2단계+)은 연기도 분홍색
  const houseLevels = useMemo(() => residents.map((r) => guestLevels?.[r.id] ?? 0), [residents, guestLevels]);
  // 내 집 순서 (스토리 사진 찍기용)
  const myIndex = residents.findIndex((r) => r.isMe);
  // 스토리 사진을 찍는 동안만 true: 내 집을 꾸밈 없는 0단계 모습으로 그립니다 (12.4 사용자 요청: 스토리 이미지에 꾸민 모습이 보이면 스포)
  const [capturing, setCapturing] = useState(false);
  // 화면에 그릴 집 단계 (걷기 높이 계산은 houseLevels 그대로 → 찍는 순간 캐릭터가 마루에서 떨어지지 않음)
  const drawnLevels = useMemo(
    () => (capturing && myIndex >= 0 ? houseLevels.map((lv, i) => (i === myIndex ? 0 : lv)) : houseLevels),
    [capturing, myIndex, houseLevels],
  );
  // 울퉁불퉁한 눈밭: 숲 끝(울타리 + 30)까지. 그 바깥은 평평한 먼 눈밭
  const fence = villageRadius + FENCE_MARGIN;
  const detailRadius = fence + 30;
  // 지형은 집 자리·마을 크기가 바뀔 때만 다시 만듭니다
  const terrain = useMemo(() => createTerrain(slots, fence, detailRadius), [slots, fence, detailRadius]);
  // 캐릭터가 서는 높이 = 땅 높이, 대문 앞 마루 위에서는 마루 바닥 높이 (1단계 이상인 집, 12.4)
  const residentSlots = useMemo(() => slots.slice(0, residents.length), [slots, residents.length]);
  const residentIds = useMemo(() => residents.map((r) => r.id), [residents]);
  const deckBases = useMemo(() => residentSlots.map((s) => deckBaseY(s, terrain.heightAt)), [residentSlots, terrain]);
  const walkHeightAt = useMemo(
    () => (x: number, z: number) => {
      const ground = terrain.heightAt(x, z);
      const deck = deckSurfaceAt(x, z, residentSlots, houseLevels, deckBases);
      return deck === null ? ground : Math.max(ground, deck);
    },
    [terrain, residentSlots, houseLevels, deckBases],
  );
  // 펫을 데리고 있는 캐릭터들 (꾸미기 값의 pet 칸, 12.10). 다른 주민은 지금 접속해 있는 사람만 Pets가 골라 그립니다
  const petOwners = useMemo(() => {
    const list: PetOwner[] = [];
    if (isPetKey(playerParts.pet)) list.push({ id: null, objectName: PLAYER_OBJECT_NAME, kind: playerParts.pet });
    for (const [id, parts] of Object.entries(remoteParts)) {
      if (isPetKey(parts.pet)) list.push({ id, objectName: `remote:${id}`, kind: parts.pet });
    }
    return list;
  }, [playerParts, remoteParts]);
  return (
    <Canvas
      // frameloop: "always"는 매 장면 계속 그리기, "demand"는 꼭 필요할 때(화면 크기가 바뀔 때 등)만 그리기
      frameloop={paused ? "demand" : "always"}
      // dpr: 해상도 배율을 1~2배로 제한해 배터리와 속도를 아낍니다
      // (11.25: 1.5배 제한 + 자동 낮추기를 써 봤지만 화질이 눈에 띄게 나빠져 사용자 요청으로 되돌림)
      // 홍보 촬영 모드에서만 6배까지 허용: 휴대폰 크기 화면(360×640)을 배율 3으로 찍으면 1080×1920, 배율 6이면 4K(2160×3840) 원본이 됩니다
      // (12.5 3배 → 12.7 6배: 4K에서도 이름표·감정표현이 폰 화면과 같은 비율로 보이게. shoot.cjs --phone-ui)
      dpr={trailer ? [1, 6] : [1, 2]}
      camera={{ fov: CAMERA_FOV, near: 0.5, far: 300 }}
      // stencil: 반투명한 집 뒤의 우체통·캐릭터를 또렷하게 보이게 하는 "도장 판"을 켭니다 (showThrough.ts)
      gl={{ stencil: true }}
      // shadows: 그림자 기능 켜기. 실제 그림자는 밤의 달빛만 만듭니다 (낮에는 그림자 계산 없음)
      shadows
    >
      {/* 장면 안의 전구·가로등이 지금 밤인지 알 수 있게 합니다 */}
      <NightContext.Provider value={sky !== "day"}>
      {/* 하늘색 배경 + 먼 곳이 하늘색으로 흐려지는 안개 */}
      <color attach="background" args={[theme.sky]} />
      <fog attach="fog" args={[theme.sky, ...theme.fog]} />

      {sky === "day" ? (
        <>
          {/* 아침 조명: 그림자 없이 은은한 하늘빛 + 해 방향 빛 (휴대폰 성능을 위해) */}
          <hemisphereLight args={["#ffffff", "#dbe6f2", 2.0]} />
          <directionalLight position={[8, 16, 10]} intensity={1.1} />
          {/* 아침에도 내리는 눈 (시안 미니어처: 흰색, 불투명도 0.75) */}
          <VillageSnow villageRadius={villageRadius + FENCE_MARGIN} color="#ffffff" opacity={0.75} />
        </>
      ) : (
        <>
          {/* Suspense: 별 등 준비하는 동안 기다림 */}
          <Suspense fallback={null}>
            {/* 밤 = 예전 시안 "미니어처 밤" */}
            <NightAtmosphere villageRadius={villageRadius + FENCE_MARGIN} slots={slots} heightAt={terrain.heightAt} />
          </Suspense>
          {/* 그림자를 만들고 받을 물체 표시 */}
          <ShadowFlags />
          {/* 빛 번짐 등 화면 필터 */}
          <SkyEffects />
        </>
      )}

      {trailer ? trailer.camera : <FollowCamera treeView={treeView} dressView={dressView} />}
      <NameTagProjector tags={nameTags} />
      {storyCaptureRef && (
        <StoryCapture
          captureRef={storyCaptureRef}
          slot={myIndex >= 0 ? slots[myIndex] : undefined}
          onActiveChange={setCapturing}
          manualRender={sky === "day"}
        />
      )}
      <MailboxPromptProjector spots={mailboxSpots} onNearChange={onNearMailboxChange} />
      {playerBubble && <PlayerBubbleProjector />}

      {/* 모델 파일을 받는 동안은 하늘색 배경만 보입니다 (불러오는 중 문구는 VillageView가 HTML로 띄움) */}
      <Suspense fallback={null}>
        <Ground
          radius={villageRadius + 80}
          detailRadius={detailRadius}
          terrain={terrain}
          onGroundPointerDown={onGroundPointerDown}
        />
        <GiantTree lit={hasDecor(level, "tree_lights_upgrade")} />
        <Lamps />
        {/* 울타리: 집 원보다 바깥. 숲은 울타리 바깥에 심습니다 */}
        <Fence radius={villageRadius + FENCE_MARGIN} />
        <Forest villageRadius={villageRadius + FENCE_MARGIN} heightAt={terrain.heightAt} />

        {residents.map((resident, i) => {
          const slot = slots[i];
          return (
            <group key={resident.id}>
              {trailer ? (
                // 촬영 모드: 촬영 중에 새로 생긴 집은 톡 솟아오르듯 나타납니다 (사용법 영상 1편)
                <PopIn position={[slot.x, 0, slot.z]}>
                  <House
                    position={[0, 0, 0]}
                    rotation={slot.rotation}
                    wallColor={VILLAGE_COLORS.walls[i % VILLAGE_COLORS.walls.length]}
                    guestLevel={drawnLevels[i]}
                  />
                </PopIn>
              ) : (
                <House
                  position={[slot.x, 0, slot.z]}
                  rotation={slot.rotation}
                  wallColor={VILLAGE_COLORS.walls[i % VILLAGE_COLORS.walls.length]}
                  guestLevel={drawnLevels[i]}
                />
              )}
            </group>
          );
        })}

        {/* 모든 우체통을 한 번에 그립니다 (12.4 집 경량화 ②: 몸통·보냄 불·빛 번짐 각 1번) */}
        <Mailboxes slots={slots} residentIds={residentIds} sentTo={sentTo} onSelect={onMailboxSelect} couple={couple} />
        {/* 우체통 리스는 모든 우체통 것을 한 번에 그립니다 */}
        <MailboxWreaths slots={slots} couple={couple} />

        {/* 산타 비행(F018): 연출 기간 + 100% 달성(10단계) + 트리 전체 보기, 세 가지가 모두 맞을 때만 */}
        <Decorations level={level} slots={slots} ornaments={ornaments} onOrnamentPick={onOrnamentPick} santaFlying={christmas && treeView && level >= 10} christmas={christmas} />
        {/* 12.25 ~ 12.26: 트리 위 하늘에 "Merry Christmas" 글자 폭죽 (모든 마을) */}
        {christmas && <MerryFireworks />}
        {/* 집집마다 굴뚝 연기 (아침·밤 모두) */}
        <ChimneySmoke slots={residentSlots} levels={drawnLevels} sky={sky} />
        {/* 마을 밖 편지로 꾸며진 집들 (안 B): 창문 불빛·리스·랜턴·지붕 전구… */}
        <GuestHouseDecor slots={residentSlots} levels={drawnLevels} heightAt={terrain.heightAt} />
        {/* 걸을 수 있는 범위: 울타리 바로 안쪽까지. 캐릭터 높이는 땅 + 대문 앞 마루 (walkHeightAt) */}
        <Player
          parts={playerParts}
          store={walkStore}
          slots={slots}
          houseLevels={houseLevels}
          boundsRadius={villageRadius + FENCE_MARGIN - FENCE_INNER_GAP}
          heightAt={walkHeightAt}
          start={playerStart}
          emoteStore={emoteStore}
          screen={characterScreen}
          dressing={dressView}
        />
        {/* 함께 걷기: 같은 마을에 접속해 있는 다른 주민들 (보관함이 비어 있으면 아무것도 그리지 않음) */}
        <RemotePlayers
          store={remoteStore}
          partsById={remoteParts}
          emoteStore={emoteStore}
          slots={slots}
          boundsRadius={villageRadius + FENCE_MARGIN - FENCE_INNER_GAP}
          heightAt={walkHeightAt}
        />
        {/* 캐릭터 뒤를 따라다니는 펫 (12.10). 펫을 데리고 있는 사람이 없으면 그리지 않아 모델 파일도 받지 않습니다 */}
        {petOwners.length > 0 && <Pets owners={petOwners} remoteStore={remoteStore} heightAt={walkHeightAt} dressView={dressView} />}
        {!trailer && <TapMarker store={walkStore} heightAt={walkHeightAt} />}
        {trailer?.extra}
      </Suspense>
      </NightContext.Provider>
    </Canvas>
  );
}

// memo: 넘겨받는 값이 하나도 안 바뀌면 이 부품(3D 장면 전체)을 다시 훑지 않습니다. (11.26 성능)
// 우체통 가까이 갈 때·안내 문구가 뜰 때·메뉴를 열 때마다 장면 전체를 다시 훑던 일을 없앱니다.
export default memo(VillageScene);
