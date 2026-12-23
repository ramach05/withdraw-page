import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Security upgrade adopted through the agent flow: keeps the app pinned to patched Next.js
    agentUpgrade: "security",
  },
};

export default nextConfig;
