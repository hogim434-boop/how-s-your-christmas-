"use client";

// 화면을 그리다 브라우저에서 오류가 났을 때 보이는 "마지막 안전망" 화면입니다. (12.4)
// 💡 이 파일이 없으면 Next.js 기본 화면(검은 바탕 영어 "This page couldn't load")이 뜹니다.
//
// 하는 일 세 가지
//  1. 오류 내용을 서버(/api/client-error)에 알립니다 → Vercel 대시보드 Logs에서 어떤 오류였는지 볼 수 있습니다
//  2. "새 배포 때문에 옛 조각 파일을 못 받은 오류(ChunkLoadError)"면 사용자 몰래 바로 새로고침합니다
//     💡 사이트를 연 뒤 새 버전이 배포되면, 브라우저가 아는 옛 파일 이름이 서버에서 사라져 이 오류가 납니다.
//        새로고침하면 새 버전 파일 목록을 받아 오므로 대부분 바로 해결됩니다.
//  3. 그 밖의 오류면 서비스 분위기에 맞춘 안내 화면(일본어·한국어·영어)을 보여 줍니다
//
// ⚠️ 이 화면은 바깥 틀(layout.tsx)을 "대신"하므로 html·body를 직접 쓰고, globals.css(Tailwind)도 적용되지 않습니다.
//    그래서 모양은 style 속성으로 직접 정합니다.

import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_LOCALE, getMessages, htmlLang } from "@/i18n/messages";
import { loadLocale } from "@/lib/village/preferences";
import { readSession, writeSession } from "@/lib/storage";

/** 새 배포 때문에 조각 파일을 못 받았을 때 브라우저마다 내는 오류 문구 */
const CHUNK_ERROR_PATTERN =
  /ChunkLoadError|Loading (CSS )?chunk|Failed to load chunk|Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module/i;

/** 자동 새로고침을 한 시각을 적어 두는 칸 (이 탭에서만) */
const AUTO_RELOAD_KEY = "hyc:error-auto-reload-at";
/** 자동 새로고침 뒤 이 시간(30초) 안에 또 오류가 나면 다시 새로고침하지 않습니다 (무한 새로고침 방지) */
const AUTO_RELOAD_COOLDOWN_MS = 30_000;

function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return CHUNK_ERROR_PATTERN.test(`${error.name} ${error.message}`);
}

/** 방금(30초 안에) 자동 새로고침을 했는지 */
function reloadedRecently(): boolean {
  const at = Number(readSession(AUTO_RELOAD_KEY));
  return Number.isFinite(at) && Date.now() - at < AUTO_RELOAD_COOLDOWN_MS;
}

/** 오류 내용을 서버에 알립니다. 실패해도 화면에는 영향이 없습니다 */
function reportError(error: unknown, autoReload: boolean) {
  const err = error instanceof Error ? error : new Error(String(error));
  const body = JSON.stringify({
    name: err.name,
    message: err.message,
    stack: err.stack,
    // digest: 서버에서 난 오류일 때 붙는 식별 번호 (Vercel 로그의 서버 오류와 짝을 맞출 때 씁니다)
    digest: (err as Error & { digest?: string }).digest,
    url: window.location.href,
    userAgent: navigator.userAgent,
    autoReload,
  });
  // sendBeacon: 곧 새로고침되어 페이지가 사라져도 끝까지 보내 주는 전송 방법입니다
  const sent = navigator.sendBeacon?.("/api/client-error", new Blob([body], { type: "application/json" }));
  if (!sent) {
    fetch("/api/client-error", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  }
}

// 저장된 언어는 브라우저에서만 읽을 수 있어서, 서버용 값(기본 언어)과 브라우저용 값을 나눠 알려 줍니다
const noSubscribe = () => () => {};

export default function GlobalError({ error }: { error: unknown }) {
  const locale = useSyncExternalStore(noSubscribe, loadLocale, () => DEFAULT_LOCALE);
  const t = getMessages(locale);

  // 이번 오류를 자동 새로고침으로 처리할지 (조각 파일 오류이고, 방금 새로고침한 적이 없을 때)
  const willAutoReload = typeof window !== "undefined" && isChunkLoadError(error) && !reloadedRecently();

  useEffect(() => {
    reportError(error, willAutoReload);
    if (willAutoReload) {
      writeSession(AUTO_RELOAD_KEY, String(Date.now()));
      window.location.reload();
    }
  }, [error, willAutoReload]);

  return (
    <html lang={htmlLang(locale)}>
      <head>
        <title>{t.appName}</title>
      </head>
      <body style={styles.body}>
        {/* 자동 새로고침 중에는 안내 문구 없이 빈 화면만 잠깐 보입니다 */}
        {!willAutoReload && (
          <main style={styles.card}>
            <div aria-hidden style={styles.icon}>
              🎄
            </div>
            <h1 style={styles.title}>{t.errorPageTitle}</h1>
            <div style={styles.buttons}>
              {/* 다시 불러오기: 새 버전 파일까지 확실히 받도록 페이지 전체를 새로 엽니다 */}
              <button type="button" style={styles.primary} onClick={() => window.location.reload()}>
                {t.errorPageReload}
              </button>
              {/* 뒤로: 앞 화면이 없으면 첫 화면으로. 오류 난 화면이라 Next.js 이동(router) 대신 페이지를 새로 엽니다 */}
              <button
                type="button"
                style={styles.secondary}
                // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 오류 화면이라 새로 여는 것이 목적
                onClick={() => (window.history.length > 1 ? window.history.back() : window.location.assign("/"))}
              >
                {t.errorPageBack}
              </button>
            </div>
          </main>
        )}
      </body>
    </html>
  );
}

// 첫 화면과 같은 하늘색 바탕 + 둥근 흰 카드 (layout.tsx의 themeColor #eaf3fc 와 같은 색)
const styles = {
  body: {
    margin: 0,
    minHeight: "100dvh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eaf3fc",
    color: "#2b3a4a",
    fontFamily: '"Hiragino Maru Gothic ProN", "Zen Maru Gothic", "Apple SD Gothic Neo", system-ui, sans-serif',
    padding: 24,
    boxSizing: "border-box",
  },
  card: {
    width: "100%",
    maxWidth: 340,
    background: "#ffffff",
    borderRadius: 24,
    padding: "32px 24px",
    textAlign: "center",
    boxShadow: "0 8px 24px rgba(43, 58, 74, 0.12)",
  },
  icon: { fontSize: 40, lineHeight: 1 },
  title: { fontSize: 18, fontWeight: 700, margin: "16px 0 24px" },
  buttons: { display: "flex", gap: 8, justifyContent: "center" },
  primary: {
    border: "none",
    borderRadius: 999,
    padding: "12px 20px",
    fontSize: 15,
    fontWeight: 700,
    background: "#c0392b",
    color: "#ffffff",
    cursor: "pointer",
  },
  secondary: {
    border: "1px solid #c9d6e3",
    borderRadius: 999,
    padding: "12px 20px",
    fontSize: 15,
    background: "#ffffff",
    color: "#2b3a4a",
    cursor: "pointer",
  },
} satisfies Record<string, React.CSSProperties>;
