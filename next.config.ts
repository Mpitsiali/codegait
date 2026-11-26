import type { NextConfig } from "next";

// GitHub Pages serves a project site under /<repo-name>. The deploy workflow sets this.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  // Static site: `next build` writes plain HTML/CSS/JS to out/. No server needed.
  output: "export",
  basePath,
  // /new/ -> out/new/index.html, which GitHub Pages serves without extra config.
  trailingSlash: true,
  images: { unoptimized: true },
  experimental: {
    agentFeedback: true,
  },
};

export default nextConfig;
