// 마을 만들기 흐름(/start)의 배경입니다. (12.8)
//
// 💡 왜 필요한가요?
//    첫 화면은 밤 마을 영상인데, 버튼을 누르면 평평한 남색 화면이 나와서 갑자기 밋밋해졌습니다.
//    아래쪽에서 마을 불빛처럼 은은하게 번지는 빛과 천천히 내리는 눈을 깔아, 같은 밤 마을 안에 있는 느낌을 이어 줍니다.
// 💡 눈송이는 CSS 움직임만 써서 가볍습니다(3D·그림 파일 없음). "움직임 줄이기"를 켠 사람에게는 멈춘 채로 보입니다.
// 💡 눈송이 자리는 고정된 표로 정합니다. 무작위(Math.random)로 정하면 서버와 휴대폰이 그린 화면이 서로 달라집니다.

/** 눈송이: [가로 위치 %, 크기 px, 떨어지는 시간 초, 시작 지연 초, 옆으로 흐르는 거리 px, 진하기] */
const FLAKES: [number, number, number, number, number, number][] = [
  [4, 3, 14, -2, 18, 0.55], [11, 2, 18, -9, -10, 0.4], [19, 4, 16, -5, 14, 0.5], [27, 2, 20, -14, 8, 0.35],
  [34, 3, 15, -1, -16, 0.5], [42, 2, 19, -11, 12, 0.4], [50, 3, 17, -6, -8, 0.45], [57, 4, 21, -16, 16, 0.5],
  [64, 2, 15, -3, -12, 0.35], [71, 3, 18, -12, 10, 0.5], [78, 2, 16, -7, -14, 0.4], [85, 4, 20, -4, 12, 0.55],
  [92, 3, 17, -13, -10, 0.45], [97, 2, 19, -8, 8, 0.35], [15, 2, 22, -18, 6, 0.3], [46, 2, 23, -20, -6, 0.3],
  [68, 3, 22, -17, 10, 0.35], [88, 2, 24, -21, -8, 0.3],
];

export function StartBackdrop() {
  return (
    // fixed + -z-0: 화면 뒤에 붙어서, 내용이 길어져도 배경은 그대로 있습니다. 꾸밈이라 화면 읽기·누르기 모두 무시합니다
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      {/* 아래쪽 따뜻한 불빛 번짐 + 위쪽은 더 깊은 밤하늘 */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 55% at 50% 112%, rgba(255, 196, 120, 0.22) 0%, rgba(255, 196, 120, 0.06) 45%, transparent 70%), linear-gradient(180deg, #141a3c 0%, #1c2550 55%, #232c5c 100%)",
        }}
      />
      {FLAKES.map(([left, size, duration, delay, drift, alpha], i) => (
        <span
          key={i}
          // hidden motion-safe:block: "움직임 줄이기"를 켠 사람에게는 눈송이를 아예 숨깁니다 (멈춘 눈송이가 위에 한 줄로 늘어서지 않게)
          className="absolute top-0 hidden rounded-full bg-white motion-safe:block motion-safe:animate-[backdrop-snow_linear_infinite]"
          style={{
            left: `${left}%`,
            width: size,
            height: size,
            opacity: alpha,
            animationDuration: `${duration}s`,
            animationDelay: `${delay}s`,
            ["--drift" as string]: `${drift}px`,
          }}
        />
      ))}
    </div>
  );
}
