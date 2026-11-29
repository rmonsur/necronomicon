import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: true,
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
