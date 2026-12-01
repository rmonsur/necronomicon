import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// GitHub Pages serves the site under /necronomicon; local builds use the root.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  assetPrefix: basePath || undefined,
  outputFileTracingRoot: join(dirname(fileURLToPath(import.meta.url)), "../.."),
  images: { unoptimized: true },
  reactStrictMode: true,
  transpilePackages: ["@necro/core"],
  webpack: (config) => {
    // The TypeScript compiler API probes Node modules that do not exist in the browser.
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
      os: false,
      crypto: false,
      perf_hooks: false,
      inspector: false,
      module: false,
      url: false,
      util: false,
      stream: false,
      child_process: false,
      tty: false,
      net: false,
    };
    return config;
  },
};

export default nextConfig;
