import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: "production",
  output: "standalone",
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["better-sqlite3"],
  turbopack: {
    root: process.cwd(),
  },
  experimental: {
    agentFeedback: true,
    useTypeScriptCli: false,
  },
};

export default nextConfig;
