import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // 링크 미리보기를 만드는 메신저 봇 목록입니다.
  // 💡 Next.js는 보통 미리보기 정보(<meta>)를 화면을 먼저 보낸 "뒤에" 이어서 보냅니다(스트리밍).
  //    그런데 일부 봇은 맨 앞부분(<head>)만 읽고 떠나서, 언어별 미리보기 문구를 못 봅니다.
  //    여기 적힌 봇에게는 미리보기 정보를 다 정한 다음 한 번에 보내 줍니다.
  //    Next.js 기본 목록(Slackbot·facebookexternalhit 등)에 카카오톡·LINE·텔레그램 봇을 더했습니다.
  htmlLimitedBots:
    /[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight|kakaotalk-scrap|Kakao|line-poker|Line\/|TelegramBot/i,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
