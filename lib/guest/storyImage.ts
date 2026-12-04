// 인스타 스토리에 올릴 공유 이미지(1080×1920, 스토리 화면 비율)를 브라우저에서 그립니다. (안 B, 12.3)
// 12.4 3차 디자인(사용자 선택 A안): 마을 3D 화면에서 찍은 "내 집 실제 사진"을 꽉 채우고,
//   위에는 제목, 아래에는 링크 스티커 자리만 둡니다 (위아래를 어둡게 덮어 글자가 잘 읽히게).
//   사진을 못 찍은 경우(3D 화면이 없을 때 등)에는 집 그림(SVG)을 밤하늘 위에 올려 대신합니다.
// 💡 canvas: 브라우저 안의 "그림판". 글자·도형·그림을 그린 뒤 PNG 파일로 꺼낼 수 있습니다.
//    서버를 거치지 않아 빠르고, 이미지 파일을 따로 저장해 둘 필요도 없습니다.

export const STORY_IMAGE_SIZE = { width: 1080, height: 1920 } as const;

type StoryImageText = { headline: string; sub: string; sticker: string; appName: string };

/** 화면에 그려진 SVG 그림(<svg>)을 canvas에 그릴 수 있는 이미지로 바꿉니다 */
function svgToImage(svg: SVGSVGElement, width: number, height: number): Promise<HTMLImageElement> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  // 파일로 꺼낸 SVG는 "이것이 SVG"라는 표시(xmlns)와 크기가 있어야 그려집니다
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("집 그림을 이미지로 바꾸지 못했습니다"));
    };
    img.src = url;
  });
}

/** 가운데 정렬로 글을 쓰되, 너비를 넘으면 줄을 바꿉니다 (한·일 글자는 띄어쓰기가 없어도 글자 단위로 나눔). 마지막 줄 아래 y를 돌려줍니다 */
function fillWrapped(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number): number {
  const lines: string[] = [];
  let line = "";
  for (const ch of [...text]) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line);
      line = ch.trimStart();
    } else line += ch;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return y + lines.length * lineHeight;
}

/** 이미지 색 (밤 마을 화면과 어울리는 남색 + 크림색 글자 + 금색 서비스 이름) */
const STORY = {
  night: "#0d1330",
  cream: "#fff6e5",
  gold: "#f2d38a",
} as const;

/** 그림을 상자에 꽉 차게(넘치는 쪽은 잘라서) 그립니다 — CSS의 object-fit: cover 와 같음 */
function drawCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, W: number, H: number) {
  const scale = Math.max(W / img.width, H / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}

/** 사진이 없을 때: 밤하늘 위에 집 그림을 올린 대신 그림 */
async function fallbackVisual(houseSvg: SVGSVGElement, W: number, H: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("그림판(canvas)을 쓸 수 없습니다");
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#121a3a");
  sky.addColorStop(1, "#2a3570");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const house = await svgToImage(houseSvg, 960, 800);
  ctx.drawImage(house, 60, 560, 960, 800);
  return canvas;
}

/**
 * 공유 이미지를 PNG 파일로 만듭니다
 * @param photo 마을 3D 화면에서 찍은 내 집 사진 (없으면 houseSvg 그림으로 대신)
 */
export async function buildStoryImage(
  photo: HTMLCanvasElement | null,
  houseSvg: SVGSVGElement,
  text: StoryImageText,
  fontFamily: string,
): Promise<File> {
  const { width: W, height: H } = STORY_IMAGE_SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("그림판(canvas)을 쓸 수 없습니다");

  // 글꼴이 다 불러와진 뒤에 그려야 글자가 기본 글꼴로 바뀌지 않습니다
  await document.fonts?.ready;

  // ① 내 집 사진을 꽉 채우기
  ctx.fillStyle = STORY.night;
  ctx.fillRect(0, 0, W, H);
  drawCover(ctx, photo ?? (await fallbackVisual(houseSvg, W, H)), W, H);

  // ② 위·아래를 어둡게 덮어 글자가 잘 보이게 (가운데의 집은 그대로)
  const top = ctx.createLinearGradient(0, 0, 0, H * 0.36);
  top.addColorStop(0, "rgba(13,19,48,0.88)");
  top.addColorStop(1, "rgba(13,19,48,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, H * 0.36);
  const bottom = ctx.createLinearGradient(0, H * 0.6, 0, H);
  bottom.addColorStop(0, "rgba(13,19,48,0)");
  bottom.addColorStop(1, "rgba(13,19,48,0.92)");
  ctx.fillStyle = bottom;
  ctx.fillRect(0, H * 0.6, W, H * 0.4);

  // ③ 제목·부제
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = STORY.cream;
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 24;
  // 제목은 되도록 한 줄에: 너비를 넘으면 글자를 조금씩 줄입니다 (너무 길면 64px에서 멈추고 줄을 바꿈)
  let headlineSize = 92;
  do {
    ctx.font = `800 ${headlineSize}px ${fontFamily}`;
    if (ctx.measureText(text.headline).width <= 920) break;
    headlineSize -= 4;
  } while (headlineSize > 64);
  const afterHeadline = fillWrapped(ctx, text.headline, W / 2, 170, 920, headlineSize * 1.25);
  ctx.globalAlpha = 0.82;
  ctx.font = `600 40px ${fontFamily}`;
  fillWrapped(ctx, text.sub, W / 2, afterHeadline + 24, 880, 56);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";

  // ④ "여기를 눌러요" 화살표 (12.4 사용자 요청: 점선 상자는 실제 링크 스티커 크기와 안 맞아서 없애고 화살표만)
  //    보는 사람에게 "아래 링크를 눌러 편지 쓰기"를 알려 주고, 올리는 사람은 화살표 아래에 링크 스티커를 놓으면 됩니다
  ctx.textBaseline = "middle";
  ctx.fillStyle = STORY.cream;
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 18;
  ctx.font = `700 44px ${fontFamily}`;
  ctx.fillText(text.sticker, W / 2, H - 480);
  // 둥근 끝의 아래 화살표 (몸통 + 꺾쇠 머리)
  const ax = W / 2;
  const top0 = H - 425;
  const tip = H - 315;
  ctx.strokeStyle = STORY.cream;
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(ax, top0);
  ctx.lineTo(ax, tip);
  ctx.moveTo(ax - 44, tip - 44);
  ctx.lineTo(ax, tip);
  ctx.lineTo(ax + 44, tip - 44);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";

  // ⑤ 서비스 이름
  ctx.fillStyle = STORY.gold;
  ctx.font = `700 34px ${fontFamily}`;
  ctx.fillText(text.appName, W / 2, H - 130);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("공유 이미지를 만들지 못했습니다");
  return new File([blob], "howsyourchristmas-story.png", { type: "image/png" });
}
