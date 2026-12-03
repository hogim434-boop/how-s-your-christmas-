// 인스타 스토리에 올릴 공유 이미지(1080×1920, 스토리 화면 비율)를 브라우저에서 그립니다. (안 B, 12.3)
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

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** 공유 이미지를 PNG 파일로 만듭니다 */
export async function buildStoryImage(houseSvg: SVGSVGElement, text: StoryImageText, fontFamily: string): Promise<File> {
  const { width: W, height: H } = STORY_IMAGE_SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("그림판(canvas)을 쓸 수 없습니다");

  // 글꼴이 다 불러와진 뒤에 그려야 글자가 기본 글꼴로 바뀌지 않습니다
  await document.fonts?.ready;

  // 밤하늘 바탕 + 눈송이 점 (매번 같은 자리에 찍히도록 정해진 계산으로)
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#121a3a");
  sky.addColorStop(1, "#2c2f6e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  for (let i = 0; i < 90; i++) {
    // 💡 sin 값의 소수 부분은 "무작위처럼 보이지만 매번 같은" 숫자라 점이 줄지어 보이지 않습니다
    const x = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1 * W;
    const y = Math.abs(Math.sin(i * 78.233) * 12543.137) % 1 * H;
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";
  // 제목은 되도록 한 줄에: 너비를 넘으면 글자를 조금씩 줄입니다 (너무 길면 64px에서 멈추고 줄을 바꿈)
  let headlineSize = 96;
  do {
    ctx.font = `800 ${headlineSize}px ${fontFamily}`;
    if (ctx.measureText(text.headline).width <= 940) break;
    headlineSize -= 4;
  } while (headlineSize > 64);
  const afterHeadline = fillWrapped(ctx, text.headline, W / 2, 260, 940, headlineSize * 1.25);
  ctx.fillStyle = "#c9d2ff";
  ctx.font = `500 46px ${fontFamily}`;
  fillWrapped(ctx, text.sub, W / 2, afterHeadline + 36, 900, 64);

  // 집 그림 (지금 내 집 단계)
  const house = await svgToImage(houseSvg, 960, 800);
  ctx.drawImage(house, 60, 600, 960, 800);

  // 링크 스티커를 붙일 자리 (점선 상자)
  ctx.setLineDash([18, 14]);
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  roundRect(ctx, (W - 680) / 2, 1480, 680, 150, 40);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = `700 46px ${fontFamily}`;
  ctx.textBaseline = "middle";
  ctx.fillText(`🔗 ${text.sticker}`, W / 2, 1555);

  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = `600 40px ${fontFamily}`;
  ctx.fillText(text.appName, W / 2, 1810);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("공유 이미지를 만들지 못했습니다");
  return new File([blob], "howsyourchristmas-story.png", { type: "image/png" });
}
