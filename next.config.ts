import type { NextConfig } from "next";

// Статическая сборка для GitHub Pages: без сервера, поэтому route handlers не участвуют
const isPagesDemo = process.env.PAGES_DEMO === "1";

const nextConfig: NextConfig = {
  experimental: {
    // Security upgrade adopted through the agent flow: keeps the app pinned to patched Next.js
    agentUpgrade: "security",
  },
  ...(isPagesDemo
    ? {
        output: "export" as const,
        basePath: "/withdraw-page",
        trailingSlash: true,
        // Только .tsx считаются роутами: route.ts не должен попасть в статический экспорт
        pageExtensions: ["tsx"],
      }
    : {}),
};

export default nextConfig;
